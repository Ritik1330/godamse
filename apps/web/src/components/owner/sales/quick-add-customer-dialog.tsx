"use client";

import { Button } from "@godamse/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@godamse/ui/components/dialog";
import { Input } from "@godamse/ui/components/input";
import { Label } from "@godamse/ui/components/label";
import { useState } from "react";
import { toast } from "sonner";
import { useCreateCustomer } from "@/hooks/use-customers";
import { ApiClientError } from "@/lib/api";
import type { CustomerRecord } from "@/services/customer.service";

type QuickAddCustomerDialogProps = {
	employeeId: string;
	onCreated: (customer: CustomerRecord) => void;
	onOpenChange: (open: boolean) => void;
	open: boolean;
	warehouseId: string;
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

export function QuickAddCustomerDialog({
	employeeId,
	onCreated,
	onOpenChange,
	open,
	warehouseId,
}: QuickAddCustomerDialogProps) {
	const [shopName, setShopName] = useState("");
	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [address, setAddress] = useState("");
	const createMutation = useCreateCustomer();

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		e.stopPropagation();

		try {
			const response = await createMutation.mutateAsync({
				shopName: shopName.trim(),
				name: name.trim(),
				phone: phone.trim() || undefined,
				address: address.trim() || undefined,
				warehouseId,
				assignedEmployeeId: employeeId,
			});
			toast.success("New shop added & assigned");
			setShopName("");
			setName("");
			setPhone("");
			setAddress("");
			onCreated(response.data);
			onOpenChange(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Quick Add New Shop</DialogTitle>
					<DialogDescription>
						Adds shop to directory and links it to this worker&apos;s route.
					</DialogDescription>
				</DialogHeader>
				<form className="space-y-3" onSubmit={handleSubmit}>
					<div className="space-y-1.5">
						<Label htmlFor="qa-shop">Shop Name</Label>
						<Input
							id="qa-shop"
							onChange={(e) => setShopName(e.target.value)}
							placeholder="Sharma Cold Drinks"
							required
							value={shopName}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor="qa-name">Owner / Contact Name</Label>
						<Input
							id="qa-name"
							onChange={(e) => setName(e.target.value)}
							placeholder="Mohan Sharma"
							required
							value={name}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor="qa-phone">WhatsApp / Phone</Label>
						<Input
							id="qa-phone"
							onChange={(e) => setPhone(e.target.value)}
							placeholder="9876543210"
							value={phone}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor="qa-addr">Address (optional)</Label>
						<Input
							id="qa-addr"
							onChange={(e) => setAddress(e.target.value)}
							placeholder="Station Road"
							value={address}
						/>
					</div>
					<DialogFooter>
						<Button
							onClick={() => onOpenChange(false)}
							type="button"
							variant="outline"
						>
							Cancel
						</Button>
						<Button disabled={createMutation.isPending} type="submit">
							{createMutation.isPending ? "Adding..." : "Add & Select Shop"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
