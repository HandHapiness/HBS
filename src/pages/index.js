import Head from "next/head";
import dynamic from "next/dynamic";
import { getContentLive } from "@/pages/api/admin/content";
import { renderCustomHeadTags } from "@/components/CustomHeadInjector";

// Dynamic import to avoid SSR issues with R3F
const ShoeGrid = dynamic(() => import("@/components/grid/ShoeGrid"), {
  ssr: false,
});

export async function getServerSideProps() {
  try {
    const { content } = await getContentLive();
    return {
      props: {
        initialContent: content || null,
      },
    };
  } catch {
    return {
      props: {
        initialContent: null,
      },
    };
  }
}

export default function HomePage({ initialContent = null }) {
  const customHeadHtml = initialContent?.customHeadHtml || "";

  return (
    <>
      <Head>
        <title>handmadebestseller</title>
        <meta
          name="description"
          content="Explore handmadebestseller's collection of handmade Moroccan leather sandals, palm leaf bags, and traditional home decor"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        {renderCustomHeadTags(customHeadHtml)}
      </Head>
      <ShoeGrid initialContent={initialContent} />
    </>
  );
}
