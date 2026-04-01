module.exports = {
  filterByStatus: function (whereStatement, status) {
    if (status) {
      whereStatement.status = status
    }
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
