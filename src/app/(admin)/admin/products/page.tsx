'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, Edit, Trash, Copy, Loader2, Search, DatabaseZap, Download, Upload, MoreHorizontal, Store, Send, ChevronRight, ChevronDown, Layers } from 'lucide-react';
import { BulkProductUploadModal } from '@/components/admin/BulkProductUploadModal';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Swal from 'sweetalert2';
import { Pagination } from '@/components/ui/pagination';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

interface AdminProduct {
  _id: string;
  name: string;
  sku: string;
  price: number;
  salePrice?: number;
  stock: number;
  purchasePrice?: number;
  brand?: any;
  attributes?: any;
  batches?: { _id?: string, batchNumber: string; expiryDate?: Date; stock: number }[];
  isPublished: boolean;
  isFreeDelivery?: boolean;
  images?: string[];
  slug: string;
  views?: number;
  totalSales?: number;
  description?: string;
  categories?: any[];
  variants?: any[];
}

function ProductsContent() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('all');
  const [warehouses, setWarehouses] = useState<{ id: string; name: string }[]>([]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [currentPage, setCurrentPage] = useState(parseInt(searchParams.get('page') || '1'));
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const { t } = useLanguage();
  const [exportLoading, setExportLoading] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [togglingFreeDeliveryId, setTogglingFreeDeliveryId] = useState<string | null>(null);

  const handleToggleFreeDelivery = async (product: AdminProduct) => {
    const nextValue = !product.isFreeDelivery;
    setTogglingFreeDeliveryId(product._id);
    setProducts((prev) =>
      prev.map((p) => (p._id === product._id ? { ...p, isFreeDelivery: nextValue } : p))
    );
    try {
      const res = await fetch(`/api/products/${product._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isFreeDelivery: nextValue }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update free delivery');
      }
      toast.success(
        nextValue ? 'Free delivery enabled for this product' : 'Free delivery disabled for this product'
      );
    } catch (error: any) {
      setProducts((prev) =>
        prev.map((p) => (p._id === product._id ? { ...p, isFreeDelivery: !nextValue } : p))
      );
      toast.error(error?.message || 'Failed to update free delivery');
    } finally {
      setTogglingFreeDeliveryId(null);
    }
  };

  const handleDuplicate = async (productId: string) => {
    setDuplicatingId(productId);
    try {
      const res = await fetch(`/api/products/${productId}/duplicate`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        toast.success('Product duplicated successfully!', {
          action: {
            label: 'Edit Copy',
            onClick: () => router.push(`/admin/products/${data._id}/edit`),
          },
        });
        fetchProducts();
      } else {
        toast.error(data.message || 'Failed to duplicate product');
      }
    } catch {
      toast.error('Error duplicating product');
    } finally {
      setDuplicatingId(null);
    }
  };
  
  // Add Stock Modal State
  const [addStockModalOpen, setAddStockModalOpen] = useState(false);
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false);
  const [addStockProduct, setAddStockProduct] = useState<AdminProduct | null>(null);
  const [addStockBatchNumber, setAddStockBatchNumber] = useState('');
  const [addStockExpiryDate, setAddStockExpiryDate] = useState('');
  const [addStockVariants, setAddStockVariants] = useState<{variantId: string, color: string, size: string, stockToAdd: number}[]>([]);
  const [addStockTopLevel, setAddStockTopLevel] = useState(0);
  const [addingStock, setAddingStock] = useState(false);
  
  const limit = 10;

  const fetchProducts = async (signal?: AbortSignal, page = currentPage, whFilter = warehouseFilter) => {
    try {
      setLoading(true);
      const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (whFilter && whFilter !== 'all') qs.set('warehouseId', whFilter);
      const response = await fetch(`/api/products?${qs.toString()}`, { signal });
      if (!response.ok) {
        toast.error(`Failed to fetch products: ${response.status} ${response.statusText}`);
        return;
      }
      const data = await response.json();
      setProducts(Array.isArray(data.products) ? data.products : []);
      setPagination(data.pagination || { total: 0, totalPages: 1 });
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      toast.error('Failed to fetch products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = Array.isArray(d?.courierConfig?.steadfastAccounts)
          ? d.courierConfig.steadfastAccounts
          : [];
        setWarehouses(
          list
            .filter((w: any) => w?.id && w?.name)
            .map((w: any) => ({ id: String(w.id), name: String(w.name) }))
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchProducts(controller.signal, currentPage, warehouseFilter);
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [currentPage, warehouseFilter]);

  // Helper: get effective stock
  const getDisplayStock = (product: AdminProduct): number => {
    return product.stock || 0;
  };

  const getStockLabel = (): string => {
    return t("products.stock") as string;
  };


  const handleDelete = async (id: string) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: "This product will be permanently deleted!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#00D1B2',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, delete it!',
      customClass: {
        popup: 'rounded-xl',
        confirmButton: 'rounded-lg px-4 py-2 font-bold',
        cancelButton: 'rounded-lg px-4 py-2 font-bold'
      }
    });

    if (result.isConfirmed) {
      try {
        const response = await fetch(`/api/products/${id}`, {
          method: 'DELETE',
        });

        if (response.ok) {
          toast.success('Product deleted successfully');
          setSelectedIds(prev => prev.filter(selectedId => selectedId !== id));
          fetchProducts();
        } else {
          toast.error('Failed to delete product');
        }
      } catch {
        toast.error('Error deleting product');
      }
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;

    const result = await Swal.fire({
      title: `Delete ${selectedIds.length} product(s)?`,
      text: 'Selected products will be permanently deleted!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#64748b',
      confirmButtonText: `Yes, delete (${selectedIds.length})`,
      customClass: {
        popup: 'rounded-xl',
        confirmButton: 'rounded-lg px-4 py-2 font-bold',
        cancelButton: 'rounded-lg px-4 py-2 font-bold'
      }
    });

    if (result.isConfirmed) {
      setBulkDeleting(true);
      try {
        const response = await fetch('/api/products', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: selectedIds }),
        });

        const data = await response.json().catch(() => ({}));
        if (response.ok) {
          toast.success(data.message || `${selectedIds.length} product(s) deleted successfully`);
          setSelectedIds([]);
          fetchProducts();
        } else {
          toast.error(data.message || 'Failed to delete selected products');
        }
      } catch {
        toast.error('Error deleting selected products');
      } finally {
        setBulkDeleting(false);
      }
    }
  };

  const handleAddStockSubmit = async () => {
    if (!addStockProduct) {
      toast.error('Product is required');
      return;
    }

    // Check if any stock was added
    const hasStockAdded = addStockTopLevel > 0 || addStockVariants.some(v => v.stockToAdd > 0);
    if (!hasStockAdded) {
      toast.error('Please enter a quantity greater than 0');
      return;
    }

    setAddingStock(true);
    try {
      const response = await fetch('/api/products/add-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: addStockProduct._id,
          batchNumber: addStockBatchNumber,
          expiryDate: addStockExpiryDate || undefined,
          variantStocks: addStockVariants,
          topLevelStock: addStockTopLevel
        })
      });
      
      const data = await response.json();
      if (response.ok) {
        toast.success('Stock added successfully');
        setAddStockModalOpen(false);
        fetchProducts();
      } else {
        toast.error(data.message || 'Failed to add stock');
      }
    } catch {
      toast.error('An error occurred while adding stock.');
    } finally {
      setAddingStock(false);
    }
  };

  const filteredProducts = products.filter(p => {
    const searchLower = (search ?? '').toLowerCase();
    const nameLower = (p.name ?? '').toLowerCase();
    const skuLower = (p.sku ?? '').toLowerCase();
    return nameLower.includes(searchLower) || skuLower.includes(searchLower);
  });

  const toggleSelectAll = () => {
    const visibleIds = filteredProducts.map(p => p._id);
    const areAllSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id));

    if (areAllSelected) {
      setSelectedIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedIds(prev => [...prev, ...visibleIds.filter(id => !prev.includes(id))]);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const cleanDescription = (htmlStr?: string) => {
    if (!htmlStr) return 'Product description';
    return htmlStr.replace(/<\/?[^>]+(>|$)/g, "").replace(/\s+/g, ' ').trim() || 'Product description';
  };

  const getAbsoluteUrl = (urlPath?: string) => {
    if (!urlPath) return '';
    if (urlPath.startsWith('http://') || urlPath.startsWith('https://')) {
      return urlPath;
    }
    return `${window.location.origin}${urlPath.startsWith('/') ? '' : '/'}${urlPath}`;
  };

  const exportToCSV = async () => {
    let productsToExport: AdminProduct[] = [];
    setExportLoading(true);

    try {
      toast.info('Fetching products for export...');
      const response = await fetch(`/api/products?page=1&limit=1000`);
      if (response.ok) {
        const data = await response.json();
        const allProducts: AdminProduct[] = Array.isArray(data.products) ? data.products : [];
        if (selectedIds.length > 0) {
          productsToExport = allProducts.filter(p => selectedIds.includes(p._id));
        } else {
          productsToExport = allProducts;
        }
      } else {
        productsToExport = selectedIds.length > 0 
          ? products.filter(p => selectedIds.includes(p._id))
          : products;
      }

      if (productsToExport.length === 0) {
        toast.error('No products to export');
        return;
      }

      const headers = [
        'id',
        'title',
        'item_group_id',
        'description',
        'availability',
        'condition',
        'sku',
        'price',
        'sale_price',
        'link',
        'image_link',
        'brand',
        'fb_product_category',
        'colour',
        'additional_image_link',
        'colour'
      ];

      const rows: any[][] = [];

      productsToExport.forEach(p => {
        if (p.variants && p.variants.length > 0) {
          p.variants.forEach((v: any, index: number) => {
            const varPrice = v.price || p.price || 0;
            const varSalePrice = v.salePrice || p.salePrice || undefined;
            const varPriceVal = `${Math.round(varPrice)} BDT`;
            const varSalePriceVal = varSalePrice && varSalePrice < varPrice ? `${Math.round(varSalePrice)} BDT` : '';
            const varStock = v.stock !== undefined ? v.stock : (p.stock || 0);

            const primaryImage = v.image || (p.images && p.images[0]) || '';
            const additionalImages = (p.images || [])
              .filter(img => img !== primaryImage)
              .map(img => getAbsoluteUrl(img))
              .join(',');

            rows.push([
              v._id || `${p._id}-${index}`,
              p.name,
              p._id,
              cleanDescription(p.description),
              varStock > 0 ? 'in stock' : 'out of stock',
              'new',
              v.sku || p.sku || '',
              varPriceVal,
              varSalePriceVal,
              `${window.location.origin}/product/${p.slug}`,
              getAbsoluteUrl(primaryImage),
              'unknown',
              p.categories?.[0]?.name || '',
              v.color || '',
              additionalImages,
              v.color || ''
            ]);
          });
        } else {
          const priceVal = `${Math.round(p.price || 0)} BDT`;
          const salePriceVal = p.salePrice && p.salePrice < p.price ? `${Math.round(p.salePrice)} BDT` : '';
          const stockVal = p.stock || 0;

          const primaryImage = (p.images && p.images[0]) || '';
          const additionalImages = (p.images || [])
            .slice(1)
            .map(img => getAbsoluteUrl(img))
            .join(',');

          rows.push([
            p._id,
            p.name,
            p._id,
            cleanDescription(p.description),
            stockVal > 0 ? 'in stock' : 'out of stock',
            'new',
            p.sku || '',
            priceVal,
            salePriceVal,
            `${window.location.origin}/product/${p.slug}`,
            getAbsoluteUrl(primaryImage),
            'unknown',
            p.categories?.[0]?.name || '',
            '',
            additionalImages,
            ''
          ]);
        }
      });

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      ].join('\n');

      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      link.setAttribute('download', `fb_catalog_export_${dateStr}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Facebook Catalog export started');
    } catch (error) {
      toast.error('Error exporting products');
    } finally {
      setExportLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-0 pb-2 pt-[1px] md:mt-0 md:p-8 md:pt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-2 md:px-0">
        <h1 className="hidden md:block text-xl md:text-2xl font-bold tracking-tight">{t("products.title")}</h1>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" onClick={() => setBulkUploadOpen(true)} className="h-9 px-2.5 text-xs md:h-10 md:px-4 md:text-sm">
            <Upload className="mr-1.5 h-3.5 w-3.5 md:h-4 md:w-4" />
            Bulk Upload
          </Button>
          <Button variant="outline" onClick={exportToCSV} disabled={exportLoading} className="h-9 px-2.5 text-xs md:h-10 md:px-4 md:text-sm">
            {exportLoading ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 md:h-4 md:w-4 animate-spin" />
            ) : (
              <Download className="mr-1.5 h-3.5 w-3.5 md:h-4 md:w-4" />
            )}
            {selectedIds.length > 0 ? `${t("products.export")} (${selectedIds.length})` : t("products.export_all")}
          </Button>
          <Link href="/admin/products/new">
            <Button className="h-9 px-2.5 text-xs md:h-10 md:px-4 md:text-sm">
              <Plus className="mr-1.5 h-3.5 w-3.5 md:h-4 md:w-4" />
              <span>{t("products.add_product")}</span>
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-2 px-2 md:px-0 w-full">
        {/* Search */}
        <div className="relative w-full md:max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("products.search_placeholder") as string}
            className="pl-8 h-9 text-sm w-full"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {warehouses.length > 0 && (
          <select
            value={warehouseFilter}
            onChange={(e) => {
              setWarehouseFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="h-9 rounded-md border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary w-full md:w-auto"
          >
            <option value="all">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
            <option value="unassigned">Unassigned</option>
          </select>
        )}
      </div>

      <div className="rounded-md border-none md:border bg-transparent md:bg-background overflow-hidden relative">
        {selectedIds.length > 0 && (
          <div className="sticky top-0 z-20 w-full bg-primary text-primary-foreground px-4 py-2 flex items-center justify-between animate-in slide-in-from-top duration-200">
            <div className="flex items-center gap-4 text-xs md:text-sm font-medium">
              <span>{selectedIds.length} {t("products.selected")}</span>
              <Button
                variant="ghost"
                size="sm"
                className="text-primary-foreground hover:bg-white/10 text-xs h-7 px-2"
                onClick={() => setSelectedIds([])}
              >
                {t("products.deselect_all")}
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="bg-background text-primary hover:bg-background/90 text-xs h-7 px-2"
                onClick={exportToCSV}
                disabled={exportLoading || bulkDeleting}
              >
                {exportLoading ? (
                  <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                ) : (
                  <Download className="mr-2 h-3 w-3" />
                )}
                {t("products.export_selected")}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="text-xs h-7 px-2"
                onClick={handleBulkDelete}
                disabled={bulkDeleting || exportLoading}
              >
                {bulkDeleting ? (
                  <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                ) : (
                  <Trash className="mr-1.5 h-3 w-3" />
                )}
                Delete ({selectedIds.length})
              </Button>
            </div>
          </div>
        )}

        {/* Desktop View */}
        <div className="hidden md:block w-full overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 px-2.5">
                  <Checkbox
                    checked={filteredProducts.length > 0 && filteredProducts.every(p => selectedIds.includes(p._id))}
                    onCheckedChange={toggleSelectAll}
                    className="border-muted-foreground/50"
                  />
                </TableHead>
                <TableHead className="w-8 px-1"></TableHead>
                <TableHead className="w-[64px] px-2.5">{t("products.image")}</TableHead>
                <TableHead className="px-2.5">{t("products.name")}</TableHead>
                <TableHead className="px-2.5">{t("products.sku")}</TableHead>
                <TableHead className="px-2.5">{t("products.price")}</TableHead>
                <TableHead className="px-2.5">{getStockLabel()}</TableHead>
                <TableHead className="px-2.5 whitespace-nowrap">{t("products.views")} / {t("products.sales")}</TableHead>
                <TableHead className="px-2.5">{t("products.status")}</TableHead>
                <TableHead className="text-right px-2.5">{t("products.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell className="px-2.5"><Skeleton className="h-4 w-4 rounded" /></TableCell>
                    <TableCell className="px-1"></TableCell>
                    <TableCell className="px-2.5"><Skeleton className="h-10 w-10 rounded-md" /></TableCell>
                    <TableCell className="px-2.5">
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-32 rounded" />
                        <Skeleton className="h-3 w-20 rounded" />
                      </div>
                    </TableCell>
                    <TableCell className="px-2.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                    <TableCell className="px-2.5"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                    <TableCell className="px-2.5"><Skeleton className="h-4 w-12 rounded" /></TableCell>
                    <TableCell className="px-2.5"><Skeleton className="h-4 w-12 rounded" /></TableCell>
                    <TableCell className="px-2.5"><Skeleton className="h-6 w-16 rounded-full" /></TableCell>
                    <TableCell className="text-right px-2.5">
                      <div className="flex justify-end gap-1">
                        <Skeleton className="h-8 w-8 rounded-md" />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="h-24 text-center">
                    {t("products.no_products_found")}
                  </TableCell>
                </TableRow>
              ) : (
                filteredProducts.map((product) => {
                  const hasVariants = Boolean(product.variants && product.variants.length > 0);
                  const isExpanded = expandedRow === product._id;
                  const totalStock = getDisplayStock(product);

                  return (
                    <React.Fragment key={product._id}>
                      <TableRow className={selectedIds.includes(product._id) ? "bg-muted/50" : ""}>
                        <TableCell className="px-2.5">
                          <Checkbox
                            checked={selectedIds.includes(product._id)}
                            onCheckedChange={() => toggleSelect(product._id)}
                            className="border-muted-foreground/50"
                          />
                        </TableCell>
                        <TableCell className="px-1">
                          {hasVariants ? (
                            <button
                              type="button"
                              onClick={() => setExpandedRow(isExpanded ? null : product._id)}
                              className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors"
                              title="Expand variants stock"
                            >
                              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </button>
                          ) : null}
                        </TableCell>
                        <TableCell className="px-2.5">
                      <div className="h-11 w-11 overflow-hidden rounded-md border bg-muted">
                        {product.images && product.images.length > 0 ? (
                          <Image 
                            src={product.images[0]} 
                            alt={product.name} 
                            width={44}
                            height={44}
                            className="h-full w-full object-cover" 
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Plus className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium max-w-[210px] px-2.5">
                      <div className="flex flex-col">
                        <Link 
                          href={`/product/${product.slug}`} 
                          target="_blank"
                          className="truncate hover:text-primary transition-colors hover:underline decoration-primary/30 underline-offset-4"
                        >
                          {product.name}
                        </Link>
                        <span className="text-[10px] text-muted-foreground mt-0.5 truncate">
                          Brand: {product.brand?.name || product.attributes?.find((a: any) => a.key?.toLowerCase() === 'brand')?.value || 'N/A'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="px-2.5 whitespace-nowrap text-xs">{product.sku}</TableCell>
                    <TableCell className="px-2.5">
                      <div className="flex flex-col text-[10px] space-y-0.5 whitespace-nowrap">
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">{t("products.reg")}</span>
                          <span className="line-through">৳{Math.round(product.price || 0)}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">{t("products.sale")}</span>
                          <span className="font-bold text-primary">৳{Math.round(product.salePrice || product.price || 0)}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-2.5">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className={`font-bold text-sm ${totalStock <= 5 ? 'text-destructive' : 'text-foreground'}`}>
                            {totalStock} pcs
                          </span>
                          {hasVariants && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-primary/40 text-primary">
                              {product.variants!.length} Variants
                            </Badge>
                          )}
                        </div>
                        {hasVariants && (
                          <div className="flex flex-wrap gap-1 max-w-[210px]">
                            {product.variants!.slice(0, 3).map((v: any, idx: number) => (
                              <span key={idx} className="text-[10px] bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                                {v.color || ''}{v.color && v.size ? ' / ' : ''}{v.size || ''}: <b className="text-foreground">{v.stock || 0}</b>
                              </span>
                            ))}
                            {product.variants!.length > 3 && (
                              <span
                                className="text-[10px] text-primary cursor-pointer font-medium hover:underline"
                                onClick={() => setExpandedRow(isExpanded ? null : product._id)}
                              >
                                +{product.variants!.length - 3} more...
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="px-2.5">
                      <div className="flex flex-col text-xs space-y-0.5 whitespace-nowrap">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-muted-foreground">{t("products.views")}:</span>
                          <span className="font-medium text-foreground">{product.views ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-muted-foreground">{t("products.sales")}:</span>
                          <span className="font-bold text-primary">{product.totalSales ?? 0}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-2.5">
                      <div className="flex flex-col items-start gap-1.5">
                        <Badge variant={product.isPublished ? 'default' : 'secondary'}>
                          {product.isPublished ? t("products.published") : t("products.draft")}
                        </Badge>
                        <button
                          type="button"
                          onClick={() => handleToggleFreeDelivery(product)}
                          disabled={togglingFreeDeliveryId === product._id}
                          title="Toggle Free Delivery"
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                        >
                          <span
                            className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                              product.isFreeDelivery ? 'bg-primary' : 'bg-muted-foreground/30'
                            }`}
                          >
                            <span
                              className={`inline-block h-3 w-3 transform rounded-full bg-background shadow transition-transform ${
                                product.isFreeDelivery ? 'translate-x-3.5' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                          <span className={product.isFreeDelivery ? 'text-primary font-semibold' : ''}>
                            Free Del.
                          </span>
                        </button>
                      </div>
                    </TableCell>
                    <TableCell className="text-right px-2.5">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-slate-100 dark:hover:bg-slate-800">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() => {
                              setAddStockProduct(product);
                              setAddStockBatchNumber('');
                              setAddStockExpiryDate('');
                              setAddStockTopLevel(0);
                              setAddStockVariants(
                                (product.variants || []).map((v: any) => ({
                                  variantId: v._id,
                                  color: v.color || '',
                                  size: v.size || '',
                                  stockToAdd: 0
                                }))
                              );
                              setAddStockModalOpen(true);
                            }}
                            className="cursor-pointer text-orange-500 focus:text-orange-500"
                          >
                            <DatabaseZap className="h-4 w-4 mr-2" />
                            <span>{t("products.add_stock") || "Add Stock"}</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => router.push(`/admin/products/${product._id}/edit`)}
                            className="cursor-pointer"
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            <span>{t("products.edit") || "Edit"}</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDuplicate(product._id)}
                            disabled={duplicatingId === product._id}
                            className="cursor-pointer"
                          >
                            <Copy className="h-4 w-4 mr-2" />
                            <span>{duplicatingId === product._id ? 'Duplicating...' : 'Duplicate'}</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDelete(product._id)}
                            className="cursor-pointer text-destructive focus:text-destructive"
                          >
                            <Trash className="h-4 w-4 mr-2" />
                            <span>{t("products.delete") || "Delete"}</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>

                  {/* Expanded Row for Variants Stock Breakdown */}
                  {isExpanded && hasVariants && (
                    <TableRow className="bg-muted/30 border-y border-muted">
                      <TableCell colSpan={10} className="p-3 pl-12">
                        <div className="bg-background rounded-lg border p-3 space-y-2">
                          <div className="text-xs font-bold text-foreground flex items-center gap-1.5 pb-1.5 border-b">
                            <Layers className="h-3.5 w-3.5 text-primary" />
                            Variants Stock Breakdown (সাইজ ও কালার অনুযায়ী স্টক)
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
                            {product.variants!.map((v: any, vIdx: number) => (
                              <div key={vIdx} className="p-2 border rounded-md bg-muted/20 flex flex-col justify-between gap-1">
                                <div className="flex justify-between items-center font-bold text-foreground gap-2">
                                  <span className="truncate">{v.color || 'No Color'} {v.size ? `(${v.size})` : ''}</span>
                                  <Badge variant={(v.stock || 0) > 0 ? 'outline' : 'destructive'} className="text-[10px] shrink-0">
                                    {v.stock || 0} in stock
                                  </Badge>
                                </div>
                                <div className="flex justify-between items-center text-[11px] text-muted-foreground gap-2">
                                  <span>Price: ৳{Math.round(v.price || product.price)}</span>
                                  {v.sku && <span className="font-mono truncate">{v.sku}</span>}
                                </div>
                                {v.barcode && (
                                  <div className="text-[10px] font-mono text-muted-foreground">
                                    Barcode: {v.barcode}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Mobile View */}
        <div className="block md:hidden divide-y divide-border px-1">
          {loading ? (
            <div className="space-y-3 py-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="py-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-32 rounded" />
                      <Skeleton className="h-3 w-20 rounded" />
                    </div>
                  </div>
                  <Skeleton className="h-5 w-14 rounded" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">
              {t("products.no_products_found")}
            </div>
          ) : (
            filteredProducts.map((product) => {
              const primaryImage = product.images?.[0];
              return (
                <div key={product._id} className="p-3 mb-3 border border-border/50 rounded-xl bg-card shadow-sm flex flex-col gap-3 relative">
                  {/* Top section: Checkbox, Image, Title, Actions */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="pt-1 shrink-0">
                        <Checkbox
                          checked={selectedIds.includes(product._id)}
                          onCheckedChange={() => toggleSelect(product._id)}
                          className="h-4 w-4 border-muted-foreground/50"
                        />
                      </div>
                      {/* Image */}
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border bg-muted">
                        {primaryImage ? (
                          <Image 
                            src={primaryImage} 
                            alt={product.name} 
                            width={48}
                            height={48}
                            className="h-full w-full object-cover" 
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Plus className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      {/* Title & Info */}
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <Link 
                          href={`/product/${product.slug}`} 
                          target="_blank"
                          className="font-bold text-base md:text-sm text-foreground hover:text-primary transition-colors line-clamp-2 leading-tight"
                        >
                          {product.name}
                        </Link>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <Badge variant={product.isPublished ? 'default' : 'secondary'} className="text-[10px] px-2 py-0.5 font-bold tracking-tighter">
                            {product.isPublished ? t("products.live") : t("products.draft")}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => handleToggleFreeDelivery(product)}
                            disabled={togglingFreeDeliveryId === product._id}
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors ${
                              product.isFreeDelivery
                                ? 'bg-primary/10 text-primary border-primary/30'
                                : 'bg-muted/50 text-muted-foreground border-border'
                            }`}
                          >
                            {product.isFreeDelivery ? 'Free Delivery: ON' : 'Free Delivery: OFF'}
                          </button>
                          <span className="text-xs text-muted-foreground font-medium">SKU: {product.sku || 'N/A'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions Dropdown */}
                    <div className="shrink-0 -mr-1 -mt-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem 
                            onClick={() => {
                              setAddStockProduct(product);
                              setAddStockBatchNumber('');
                              setAddStockExpiryDate('');
                              setAddStockTopLevel(0);
                              setAddStockVariants(
                                (product.variants || []).map((v: any) => ({
                                  variantId: v._id,
                                  color: v.color || '',
                                  size: v.size || '',
                                  stockToAdd: 0
                                }))
                              );
                              setAddStockModalOpen(true);
                            }}
                          >
                            <DatabaseZap className="mr-2 h-4 w-4 text-orange-500" /> Add Stock
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => router.push(`/admin/products/${product._id}/edit`)}>
                            <Edit className="mr-2 h-4 w-4" /> {t("products.edit")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={duplicatingId === product._id}
                            onClick={() => handleDuplicate(product._id)}
                          >
                            <Copy className="mr-2 h-4 w-4" /> {duplicatingId === product._id ? 'Duplicating...' : 'Duplicate'}
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => handleDelete(product._id)}>
                            <Trash className="mr-2 h-4 w-4" /> {t("products.delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Detailed Information List */}
                  <div className="flex flex-col text-sm md:text-xs">
                    <div className="flex items-center justify-between py-1.5 border-t border-border/50">
                      <span className="text-muted-foreground font-medium">{t("products.brand")}</span>
                      <span className="font-semibold text-foreground">
                        {product.brand?.name || product.attributes?.find((a: any) => a.key?.toLowerCase() === 'brand')?.value || 'N/A'}
                      </span>
                    </div>
                    <div className="flex flex-col py-1.5 border-t border-border/50 gap-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground font-medium">{t("products.stock")}</span>
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold ${(getDisplayStock(product)) <= 5 ? 'text-destructive' : 'text-foreground'}`}>
                            {getDisplayStock(product)} pcs
                          </span>
                          {product.variants && product.variants.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedRow(expandedRow === product._id ? null : product._id)}
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                            >
                              <span>{expandedRow === product._id ? 'Hide' : `${product.variants.length} Variants`}</span>
                              {expandedRow === product._id ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            </button>
                          )}
                        </div>
                      </div>
                      {expandedRow === product._id && product.variants && product.variants.length > 0 && (
                        <div className="bg-muted/30 rounded-lg border p-2 space-y-1.5 mt-1">
                          <div className="text-[11px] font-bold text-foreground flex items-center gap-1 pb-1 border-b">
                            <Layers className="h-3 w-3 text-primary" />
                            Variants Stock Breakdown
                          </div>
                          <div className="grid grid-cols-1 gap-1.5 text-xs">
                            {product.variants.map((v: any, vIdx: number) => (
                              <div key={vIdx} className="p-2 border rounded-md bg-background flex flex-col gap-0.5">
                                <div className="flex justify-between items-center font-bold text-foreground">
                                  <span>{v.color || 'No Color'} {v.size ? `(${v.size})` : ''}</span>
                                  <Badge variant={(v.stock || 0) > 0 ? 'outline' : 'destructive'} className="text-[10px]">
                                    {v.stock || 0} in stock
                                  </Badge>
                                </div>
                                <div className="flex justify-between text-[11px] text-muted-foreground">
                                  <span>Price: ৳{Math.round(v.price || product.price)}</span>
                                  {v.sku && <span className="font-mono">{v.sku}</span>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-t border-border/50">
                      <span className="text-muted-foreground font-medium">{t("products.purchase_cost_price")}</span>
                      <span className="font-semibold text-foreground text-base md:text-sm">
                        ৳{Math.round(product.purchasePrice || 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-t border-border/50">
                      <span className="text-muted-foreground font-medium">{t("products.regular_price")}</span>
                      <span className="font-semibold text-muted-foreground line-through decoration-destructive/50 text-sm md:text-xs">
                        ৳{Math.round(product.price || 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-t border-border/50">
                      <span className="text-muted-foreground font-medium">{t("products.sale_retail_price")}</span>
                      <span className="font-bold text-primary text-base md:text-sm">
                        ৳{Math.round(product.salePrice || product.price || 0)}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
      
      {!loading && pagination.totalPages > 1 && (
        <div className="py-4">
          <Pagination 
            currentPage={currentPage}
            totalPages={pagination.totalPages}
            onPageChange={(page) => {
              setCurrentPage(page);
              fetchProducts(undefined, page);
              const params = new URLSearchParams(searchParams.toString());
              params.set('page', page.toString());
              router.push(`?${params.toString()}`);
            }}
          />
        </div>
      )}

      {/* Add Stock Modal */}
      <Dialog open={addStockModalOpen} onOpenChange={setAddStockModalOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Stock</DialogTitle>
          </DialogHeader>
          {addStockProduct && (
            <div className="grid gap-4 py-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold">Product</span>
                <span className="text-sm text-muted-foreground">{addStockProduct.name}</span>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <label className="text-right text-sm font-medium text-muted-foreground">Batch Number</label>
                <Input
                  className="col-span-3"
                  placeholder="e.g. BATCH-002 (Optional)"
                  value={addStockBatchNumber}
                  onChange={(e) => setAddStockBatchNumber(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <label className="text-right text-sm font-medium text-muted-foreground">Expiry Date</label>
                <Input
                  type="date"
                  className="col-span-3"
                  value={addStockExpiryDate}
                  onChange={(e) => setAddStockExpiryDate(e.target.value)}
                />
              </div>

              <div className="border-t border-border pt-4 mt-2">
                <h4 className="text-sm font-semibold mb-3">Add Stock Quantities</h4>
                {addStockVariants.length > 0 ? (
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                    {addStockVariants.map((variant, index) => (
                      <div key={variant.variantId} className="flex items-center justify-between gap-4 p-2 border rounded-md">
                        <div className="text-sm">
                          {variant.color && <span>{variant.color}</span>}
                          {variant.color && variant.size && <span className="mx-1">-</span>}
                          {variant.size && <span>{variant.size}</span>}
                        </div>
                        <Input
                          type="number"
                          min="0"
                          className="w-24 text-right"
                          value={variant.stockToAdd || ''}
                          onChange={(e) => {
                            const val = parseInt(e.target.value) || 0;
                            const newVariants = [...addStockVariants];
                            newVariants[index].stockToAdd = Math.max(0, val);
                            setAddStockVariants(newVariants);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-4 p-2 border rounded-md">
                    <span className="text-sm text-muted-foreground">Main Product Stock</span>
                    <Input
                      type="number"
                      min="0"
                      className="w-24 text-right"
                      value={addStockTopLevel || ''}
                      onChange={(e) => setAddStockTopLevel(Math.max(0, parseInt(e.target.value) || 0))}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddStockModalOpen(false)}>{t("products.cancel")}</Button>
            <Button onClick={handleAddStockSubmit} disabled={addingStock || !addStockBatchNumber.trim()}>
              {addingStock ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <DatabaseZap className="mr-2 h-4 w-4" />}
              Save Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BulkProductUploadModal
        open={bulkUploadOpen}
        onOpenChange={setBulkUploadOpen}
        onSuccess={() => fetchProducts()}
        includeFreeDelivery={true}
        includeMultiTenant={false}
      />
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={
      <div className="flex flex-col gap-4 pt-6">
        <div className="h-8 w-32 bg-muted animate-pulse rounded" />
        <div className="h-64 bg-muted animate-pulse rounded" />
      </div>
    }>
      <ProductsContent />
    </Suspense>
  );
}
