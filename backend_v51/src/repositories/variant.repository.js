const Variant = require('../models/variant.model');

const mongoose = require('mongoose');

const { parseListParams, buildSearchFilter, buildActiveFilter, runPaginatedQuery, parseOptionalPrice, parseDateParam } = require('../utils/admin-list.util');

// Criterios de orden permitidos para este listado
const VARIANT_SORT = { name_asc: { name: 1 }, price_asc: { price: 1 }, price_desc: { price: -1 } };

class VariantRepository {
  #basePopulate(query) {
    return query
      .populate('performance', 'slug city startsAt status isActive');
  }

  async create(data) {
    const variant = await Variant.create(data);
    return this.#basePopulate(Variant.findById(variant._id));
  }

  // Listado del panel de admin: entradas con filtros de sesión, disponibilidad y precio
  async findPage(query) {
    const { page, limit, search, active, sort } = parseListParams(query, VARIANT_SORT, 'name_asc');
    const filter = {
      ...buildActiveFilter(active),
      ...buildSearchFilter(search, ['name', 'sku']),
      ...(mongoose.isValidObjectId(query.performanceId) ? { performanceId: query.performanceId } : {})
    };

    // Disponibles: quedan entradas (quantity > sold). Agotadas: no queda ninguna.
    if (query.availability === 'available') filter.$expr = { $gt: ['$quantity', '$sold'] };
    if (query.availability === 'soldout') filter.$expr = { $lte: ['$quantity', '$sold'] };

    const minPrice = parseOptionalPrice(query.min_price);
    const maxPrice = parseOptionalPrice(query.max_price);
    if (minPrice !== null || maxPrice !== null) {
      filter.price = { ...(minPrice !== null ? { $gte: minPrice } : {}), ...(maxPrice !== null ? { $lte: maxPrice } : {}) };
    }

    return runPaginatedQuery({ model: Variant, filter, sort, page, limit, populate: (q) => this.#basePopulate(q) });
  }

  async findAll({ performanceId, includeInactive = false } = {}) {
    const filter = {};

    if (performanceId) filter.performanceId = performanceId;
    if (!includeInactive) filter.isActive = true;

    return this.#basePopulate(Variant.find(filter).sort({ name: 1 }));
  }

  async findById(id, includeInactive = false) {
    const filter = { _id: id };

    if (!includeInactive) filter.isActive = true;
    return this.#basePopulate(Variant.findOne(filter));
  }

  async findBySlug(slug, includeInactive = false) {
    const filter = { slug };

    if (!includeInactive) filter.isActive = true;
    return this.#basePopulate(Variant.findOne(filter));
  }

  async updateById(id, payload) {
    return this.#basePopulate(
      Variant.findOneAndUpdate({ _id: id }, payload, { new: true, runValidators: true })
    );
  }

  async softDeleteById(id) {
    return Variant.findOneAndUpdate(
      { _id: id },
      { isActive: false, deletedAt: new Date() },
      { new: true, runValidators: true }
    );
  }

  async setActiveById(id, isActive) {
    const variant = await Variant.findById(id).setOptions({ includeDeleted: true });

    if (!variant) {
      return null;
    }

    if (variant.isActive !== isActive || (isActive && variant.deletedAt)) {
      variant.isActive = isActive;

      if (isActive) {
        variant.deletedAt = null;
      }

      await variant.save();
    }

    return this.#basePopulate(Variant.findById(id).setOptions({ includeDeleted: true }));
  }

  async addImages(id, urls) {
    return Variant.findOneAndUpdate({ _id: id }, { $addToSet: { images: { $each: urls } } }, { new: true });
  }

  async removeImage(id, url) {
    return Variant.findOneAndUpdate({ _id: id }, { $pull: { images: url } }, { new: true });
  }

  async slugExists(slug, excludeId) {
    const filter = { slug };

    if (excludeId) {
      filter._id = { $ne: excludeId };
    }

    const existing = await Variant.findOne(filter)
      .setOptions({ includeDeleted: true })
      .select('_id');

    return Boolean(existing);
  }

  async findByNameInPerformance(performanceId, name, excludeId) {
    const filter = { performanceId, name };

    if (excludeId) {
      filter._id = { $ne: excludeId };
    }

    return Variant.findOne(filter).setOptions({ includeDeleted: true }).select('_id');
  }

  // Suma de entradas de las variantes activas de una sesión (excluyendo una variante opcional)
  async sumQuantityByPerformance(performanceId, excludeId) {
    const filter = { performanceId, isActive: true, deletedAt: null };

    if (excludeId) {
      filter._id = { $ne: excludeId };
    }

    const variants = await Variant.find(filter).select('quantity');
    return variants.reduce((total, variant) => total + variant.quantity, 0);
  }

  // El SKU sigue reservado aunque la variante esté borrada lógicamente
  async skuExists(sku, excludeId) {
    const filter = { sku };

    if (excludeId) {
      filter._id = { $ne: excludeId };
    }

    const existing = await Variant.findOne(filter)
      .setOptions({ includeDeleted: true })
      .select('_id');

    return Boolean(existing);
  }

  async findBySku(sku, includeInactive = false) {
    const filter = { sku };

    if (!includeInactive) filter.isActive = true;
    return this.#basePopulate(Variant.findOne(filter));
  }

  async countActiveByPerformance(performanceId) {
    return Variant.countDocuments({ performanceId, isActive: true, deletedAt: null });
  }
  async findByIdIncludingDeleted(id) {
    return Variant.findOne({ _id: id }).setOptions({ includeDeleted: true }).select('performanceId deletedAt');
  }

  async restoreById(id) {
    return this.#basePopulate(Variant.findOneAndUpdate(
      { _id: id, deletedAt: { $ne: null } },
      { isActive: true, deletedAt: null },
      { new: true, runValidators: true }
    ).setOptions({ includeDeleted: true }));
  }


  // Variante con su sesión y su concierto (para el carrito)
  findWithPerformance(id) {
    return Variant.findOne({ _id: id })
      .select('name price quantity sold isActive performanceId')
      .populate({
        path: 'performanceId',
        select: 'city startsAt endsAt capacity bookedParticipants reservedParticipants status isActive concertId',
        populate: { path: 'concertId', select: 'title slug images isActive' }
      })
      .lean();
  }

  // Descuenta entradas solo si quedan (una sola operación atómica, sin overbooking)
  reserveStock(variantId, cantidad, session) {
    return Variant.updateOne(
      {
        _id: variantId,
        isActive: true,
        deletedAt: null,
        $expr: { $gte: [{ $subtract: ['$quantity', '$sold'] }, cantidad] }
      },
      { $inc: { sold: cantidad } },
      { session }
    );
  }

  // Devuelve entradas al stock (la reserva ha caducado)
  releaseStock(variantId, cantidad, session) {
    return Variant.updateOne({ _id: variantId }, { $inc: { sold: -cantidad } }, { session });
  }
}

module.exports = new VariantRepository();
