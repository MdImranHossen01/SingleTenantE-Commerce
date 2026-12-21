'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  Edit,
  Loader2,
  MoreVertical,
  PlusCircle,
  Save,
  Settings,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import Swal from 'sweetalert2';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ProductAdminMenuProps {
  product: {
    _id: string;
    name?: string;
    slug?: string;
    price?: number;
    salePrice?: number;
    stock?: number;
  };
  variant?: 'card' | 'details';
  className?: string;
}

export function ProductAdminMenu({ product, variant = 'card', className = '' }: ProductAdminMenuProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [quickEditOpen, setQuickEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: product.name || '',
    price: String(product.price ?? 0),
    salePrice: product.salePrice ? String(product.salePrice) : '',
    stock: String(product.stock ?? 0),
  });

  const role = (session?.user as any)?.role;
  if (!role || !['admin', 'super_admin', 'manager'].includes(role)) {
    return null;
  }

  if (!product?._id) return null;

  const openQuickEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setForm({
      name: product.name || '',
      price: String(product.price ?? 0),
      salePrice: product.salePrice ? String(product.salePrice) : '',
      stock: String(product.stock ?? 0),
    });
    setQuickEditOpen(true);
  };

  const handleQuickUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!form.name.trim()) {
      toast.error('Product name is required');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/products/${product._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          price: Math.max(0, Number(form.price) || 0),
          salePrice: form.salePrice ? Math.max(0, Number(form.salePrice)) : null,
          stock: Math.max(0, Number(form.stock) || 0),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update product');
      }

      toast.success('Product updated directly from storefront!');
      setQuickEditOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error updating product');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const result = await Swal.fire({
      title: 'Delete Product?',
      text: `"${product.name || 'This product'}" will be permanently deleted.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, delete',
      customClass: {
        popup: 'rounded-xl',
        confirmButton: 'rounded-lg px-4 py-2 font-bold',
        cancelButton: 'rounded-lg px-4 py-2 font-bold',
      },
    });

    if (!result.isConfirmed) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/products/${product._id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Product deleted successfully');
        if (variant === 'details') {
          router.push('/shop');
        }
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.message || 'Failed to delete product');
      }
    } catch {
      toast.error('Error deleting product');
    } finally {
      setDeleting(false);
    }
  };

  const triggerClasses =
    variant === 'card'
      ? 'flex items-center justify-center size-7 rounded-full bg-background/90 backdrop-blur-sm border border-border/70 text-foreground hover:bg-primary hover:text-primary-foreground shadow-sm transition-colors cursor-pointer'
      : 'flex items-center justify-center size-9 rounded-full bg-card border border-border text-foreground hover:bg-primary hover:text-primary-foreground shadow-sm transition-colors cursor-pointer';

  return (
    <>
      <div
        className={className}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={deleting}
              aria-label="Product admin actions"
              title="Quick Update / Edit / Delete"
              className={triggerClasses}
            >
              {deleting ? <Loader2 className="size-3.5 animate-spin" /> : <MoreVertical className="size-4" />}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 z-[60]">
            <DropdownMenuItem onClick={openQuickEdit} className="cursor-pointer font-medium">
              <SlidersHorizontal className="mr-2 size-4 text-primary" />
              Quick Update
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/admin/products/${product._id}/edit`);
              }}
              className="cursor-pointer"
            >
              <Edit className="mr-2 size-4 text-primary" />
              Edit Product
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={handleDelete}
              className="cursor-pointer text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 size-4" />
              Delete Product
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                router.push('/admin/products');
              }}
              className="cursor-pointer"
            >
              <Settings className="mr-2 size-4 text-muted-foreground" />
              Manage Products
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                router.push('/admin/products/new');
              }}
              className="cursor-pointer"
            >
              <PlusCircle className="mr-2 size-4 text-muted-foreground" />
              Create Product
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Inline Storefront Quick Update Modal */}
      <Dialog open={quickEditOpen} onOpenChange={setQuickEditOpen}>
        <DialogContent
          className="sm:max-w-md"
          onClick={(e) => e.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle>Quick Update Product</DialogTitle>
            <DialogDescription>
              Update title, price, sale price, or stock directly from the storefront.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickUpdate} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="st-quick-name">Product Name</Label>
              <Input
                id="st-quick-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="st-quick-price">Price (৳)</Label>
                <Input
                  id="st-quick-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="st-quick-sale">Sale Price</Label>
                <Input
                  id="st-quick-sale"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Optional"
                  value={form.salePrice}
                  onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="st-quick-stock">Stock</Label>
                <Input
                  id="st-quick-stock"
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  required
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuickEditOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Save className="mr-2 size-4" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
