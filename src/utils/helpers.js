module.exports = {
  filterByStatus: function (whereStatement, status) {
    if (status) {
      whereStatement.status = status
    }
  },

  parseMultipartJSONFields: (fields) => (req, res, next) => {
    if (!req.body) req.body = {}

    for (const field of fields) {
      const value = req.body[field]

      if (value && typeof value === 'string') {
        const trimmed = value.trim()

        // Detect JSON safely
        if (
          (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
          (trimmed.startsWith('[') && trimmed.endsWith(']'))
        ) {
          try {
            req.body[field] = JSON.parse(trimmed)
          } catch (err) {
            return res.status(400).json({
              success: false,
              message: `${field.toUpperCase()}_INVALID_JSON`,
            })
          }
        }
      }
    }

    next()
  },
  getPaginationArrayJs: function (page, limit) {
    return [
      {
        $facet: {
          paginatedResults: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          totalCount: [{ $count: 'value' }],
        },
      },
      {
        $unwind: {
          path: '$totalCount',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          docs: '$paginatedResults',
          totalDocs: { $ifNull: ['$totalCount.value', 0] },
          limit,
          page,
          totalPages: {
            $ceil: {
              $divide: [{ $ifNull: ['$totalCount.value', 0] }, limit],
            },
          },
        },
      },
      {
        $project: {
          paginatedResults: 0,
          totalCount: 0,
        },
      },
    ]
  },
}
