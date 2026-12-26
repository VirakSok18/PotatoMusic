import { notFound } from "next/navigation";
import { ChartClient } from "@/components/ChartClient";
import { getChartSlice } from "@/lib/ytmusic";

export const revalidate = 900;

export default async function ChartPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const slice = await getChartSlice(id, 0, 20);
  if (!slice) {
    notFound();
  }

  return (
    <ChartClient
      id={slice.category.id}
      title={slice.category.title}
      subtitle={slice.category.subtitle}
      initialTracks={slice.tracks}
      total={slice.total}
      initialHasMore={slice.hasMore}
    />
  );
}
