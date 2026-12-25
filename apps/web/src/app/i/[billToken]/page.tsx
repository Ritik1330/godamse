import InvoiceView from "@/components/public/invoice-view";

type PublicInvoicePageProps = {
	params: Promise<{ billToken: string }>;
};

export default async function PublicInvoicePage({
	params,
}: PublicInvoicePageProps) {
	const { billToken } = await params;
	return <InvoiceView billToken={billToken} />;
}
