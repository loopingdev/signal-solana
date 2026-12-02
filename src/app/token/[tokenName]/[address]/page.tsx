import { TokenDetailPage } from "@/components/TokenDetailPage";

export default async function TokenAddressRoute({
  params,
  searchParams,
}: {
  params: Promise<{ tokenName: string; address: string }>;
  searchParams: Promise<{ pool?: string }>;
}) {
  const { address } = await params;
  const { pool } = await searchParams;
  const contractAddress = decodeURIComponent(address).trim();

  return (
    <TokenDetailPage
      contractAddress={contractAddress}
      initialPoolAddress={pool || ""}
    />
  );
}
