export type PaginationMeta = {
	hasNextPage: boolean;
	hasPrevPage: boolean;
	limit: number;
	page: number;
	pages: number;
	total: number;
};

export const apiSuccess = <T>(data: T, message: string) => ({
	success: true as const,
	status: 200 as const,
	message,
	data,
});

export const apiCreated = <T>(data: T, message: string) => ({
	success: true as const,
	status: 201 as const,
	message,
	data,
});

export const apiPaginated = <T>(
	data: T[],
	pagination: {
		limit: number;
		page: number;
		total: number;
	},
	message: string
) => {
	const pages = Math.ceil(pagination.total / pagination.limit);

	return {
		success: true as const,
		status: 200 as const,
		message,
		data,
		pagination: {
			total: pagination.total,
			page: pagination.page,
			limit: pagination.limit,
			pages,
			hasNextPage: pagination.page < pages,
			hasPrevPage: pagination.page > 1,
		} satisfies PaginationMeta,
	};
};
