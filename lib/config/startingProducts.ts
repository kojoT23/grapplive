import { catalogProducts, type CatalogProduct } from "@/lib/mock-data/catalog";
import { SHOW_SAMPLES } from "@/lib/config/samples";

// What a fresh browser starts with: nothing, outside tests and demos.
export const startingProducts: CatalogProduct[] = SHOW_SAMPLES ? catalogProducts : [];
