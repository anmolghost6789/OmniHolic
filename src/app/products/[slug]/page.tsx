import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductDetailClient } from "@/components/product-detail-client";
import { getProductBySlug } from "@/lib/services/catalogue";
import { getSqliteDb } from "@/lib/db/sqlite";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };
  return {
    title: product.seo_title || product.name,
    description: product.seo_description || product.short_description,
    openGraph: { title: product.name, description: product.short_description },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const reviews = getSqliteDb()
    .prepare(
      `SELECT r.id, r.rating, r.title, r.body, r.created_at, u.full_name
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? AND r.is_published = 1
       ORDER BY r.created_at DESC LIMIT 20`
    )
    .all(product.id);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <ProductDetailClient product={product} reviews={reviews} />
      </main>
      <SiteFooter />
    </div>
  );
}
