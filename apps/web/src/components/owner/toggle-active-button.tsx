"use client";

import { Button } from "@godamse/ui/components/button";
import { PowerOffIcon, RotateCcwIcon } from "lucide-react";

type ToggleActiveButtonProps = {
	entityName: string;
	isActive: boolean;
	onToggle: () => void;
};

export const ToggleActiveButton = ({
	entityName,
	isActive,
	onToggle,
}: ToggleActiveButtonProps) => {
	const label = isActive ? `Deactivate ${entityName}` : `Restore ${entityName}`;

	return (
		<Button
			aria-label={label}
			onClick={onToggle}
			size="icon-sm"
			title={label}
			type="button"
			variant="ghost"
		>
			{isActive ? (
				<PowerOffIcon className="text-destructive size-4" />
			) : (
				<RotateCcwIcon className="size-4" />
			)}
		</Button>
	);
};
