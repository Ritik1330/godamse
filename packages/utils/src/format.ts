const inrFormatter = new Intl.NumberFormat("en-IN", {
	style: "currency",
	currency: "INR",
	minimumFractionDigits: 2,
	maximumFractionDigits: 2,
});

const PAISE_PER_RUPEE = 100;

export const formatPaiseToINR = (paise: number): string =>
	inrFormatter.format(paise / PAISE_PER_RUPEE);

export const rupeesToPaise = (rupees: number): number =>
	Math.round(rupees * PAISE_PER_RUPEE);

export const formatPackQuantity = (
	qty: number,
	packUnit: string,
	subUnit?: string | null,
	unitsPerPack?: number | null
): string => {
	const packLabel = qty === 1 ? packUnit : `${packUnit}s`;

	if (!(subUnit && unitsPerPack) || unitsPerPack <= 0) {
		return `${qty} ${packLabel}`;
	}

	const totalSubUnits = qty * unitsPerPack;
	const subLabel = totalSubUnits === 1 ? subUnit : `${subUnit}s`;

	return `${qty} ${packLabel} (${totalSubUnits} ${subLabel})`;
};
