import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Laptop,
  CheckCircle,
  Package,
  Layers,
  Sparkles,
  ArrowRight,
  Plus,
  Trash2,
  Download,
  Info,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/ui/Toast';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Tabs } from '../components/ui/Tabs';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { Tooltip } from '../components/ui/Tooltip';
import { CardSkeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { Avatar } from '../components/ui/Avatar';
import { Dropdown } from '../components/ui/Dropdown';
import { StatusBadge } from '../components/StatusBadge';
import { formatINR, formatCompactINR } from '../utils/formatters';

interface SampleRecord {
  id: string;
  sku: string;
  name: string;
  category: string;
  stock: number;
  price: number;
  status: string;
}

export const StyleguidePage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState('buttons');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [inputVal, setInputVal] = useState('Standard Industrial Scanner');
  const [selectedKeys, setSelectedKeys] = useState<string[]>(['1']);

  const sampleData: SampleRecord[] = [
    { id: '1', sku: 'SKU-POS-001', name: 'Enterprise Touch POS Station X5', category: 'Point of Sale (POS) Terminals', stock: 45, price: 54999, status: 'IN_STOCK' },
    { id: '2', sku: 'SKU-SCN-204', name: 'Rugged 2D Industrial Barcode Scanner', category: 'Barcode & QR Scanners', stock: 8, price: 18500, status: 'LOW_STOCK' },
    { id: '3', sku: 'SKU-RFD-812', name: 'Ultra-High Frequency RFID Reader Gate', category: 'RFID Tags & Smart Readers', stock: 0, price: 124500, status: 'OUT_OF_STOCK' },
    { id: '4', sku: 'SKU-SCL-119', name: 'High Precision Inventory Counting Scale', category: 'Inventory Counting Scales', stock: 120, price: 28900, status: 'IN_STOCK' },
  ];

  const columns: Column<SampleRecord>[] = [
    { key: 'sku', header: 'SKU', sortable: true, render: (r) => <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{r.sku}</span> },
    { key: 'name', header: 'Product Name', sortable: true },
    { key: 'category', header: 'Category', sortable: true },
    { key: 'stock', header: 'Stock Units', sortable: true, align: 'right', render: (r) => <span className="font-mono">{r.stock}</span> },
    { key: 'price', header: 'Unit Price', sortable: true, align: 'right', render: (r) => <span className="font-semibold">{formatINR(r.price)}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <Breadcrumbs items={[{ label: 'System' }, { label: 'Design System & Styleguide' }]} />
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">
            ShopSense Design System
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Production-grade B2B tokens, UI primitives, and guidelines for retail & IoT enterprise software.
          </p>
        </div>

        {/* Theme toggle control */}
        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-850 dark:bg-slate-800 p-1 rounded-xl">
          <Button
            size="xs"
            variant={theme === 'light' ? 'primary' : 'ghost'}
            onClick={() => setTheme('light')}
            leftIcon={<Sun className="w-3.5 h-3.5" />}
          >
            Light
          </Button>
          <Button
            size="xs"
            variant={theme === 'dark' ? 'primary' : 'ghost'}
            onClick={() => setTheme('dark')}
            leftIcon={<Moon className="w-3.5 h-3.5" />}
          >
            Dark
          </Button>
          <Button
            size="xs"
            variant={theme === 'system' ? 'primary' : 'ghost'}
            onClick={() => setTheme('system')}
            leftIcon={<Laptop className="w-3.5 h-3.5" />}
          >
            System
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        variant="pills"
        tabs={[
          { id: 'buttons', label: 'Buttons & Badges', icon: <Sparkles className="w-4 h-4" /> },
          { id: 'inputs', label: 'Inputs & Form Controls', icon: <Layers className="w-4 h-4" /> },
          { id: 'cards', label: 'Cards & Elevation', icon: <Package className="w-4 h-4" /> },
          { id: 'dialogs', label: 'Modals & Drawers', icon: <ArrowRight className="w-4 h-4" /> },
          { id: 'table', label: 'Data Table & Formats', icon: <CheckCircle className="w-4 h-4" /> },
        ]}
      />

      {/* SECTION 1: Buttons & Badges */}
      {activeTab === 'buttons' && (
        <div className="space-y-8 animate-fade-in">
          <Card>
            <CardHeader>
              <CardTitle>Button Variants & States</CardTitle>
              <CardDescription>Strict 4/8px grid with 8px radius and smooth hover transitions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-wrap gap-3 items-center">
                <Button variant="primary">Primary Action</Button>
                <Button variant="secondary">Secondary Action</Button>
                <Button variant="outline">Outline Action</Button>
                <Button variant="subtle">Subtle Indigo</Button>
                <Button variant="ghost">Ghost Button</Button>
                <Button variant="danger" leftIcon={<Trash2 className="w-4 h-4" />}>
                  Delete Item
                </Button>
                <Button variant="success" leftIcon={<CheckCircle className="w-4 h-4" />}>
                  Approved
                </Button>
              </div>

              <div className="flex flex-wrap gap-3 items-center pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button size="xs" variant="primary">Extra Small</Button>
                <Button size="sm" variant="primary">Small</Button>
                <Button size="md" variant="primary">Medium (Default)</Button>
                <Button size="lg" variant="primary">Large Hero</Button>
                <Button variant="primary" isLoading>Loading State</Button>
                <Button variant="outline" disabled>Disabled</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status Badges & Pills</CardTitle>
              <CardDescription>Semantically colored indicators with optional live status dots.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3 items-center">
                <Badge variant="default">Default Neutral</Badge>
                <Badge variant="primary" dot>Primary Indigo</Badge>
                <Badge variant="success" dot>In Stock / Active</Badge>
                <Badge variant="warning" dot>Low Stock (4 units)</Badge>
                <Badge variant="danger" dot>Out of Stock</Badge>
                <Badge variant="info">IoT Telemetry Live</Badge>
                <Badge variant="purple">ML Model v2.4</Badge>
                <Badge variant="outline">Border Only</Badge>
              </div>

              <div className="flex flex-wrap gap-4 items-center pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-500 uppercase">Avatars:</span>
                <Avatar name="Admin User" role="ADMIN" size="sm" />
                <Avatar name="Tech Dynamics Ltd" role="VENDOR" size="md" />
                <Avatar name="Priya Sharma" role="CUSTOMER" size="lg" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* SECTION 2: Inputs */}
      {activeTab === 'inputs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
          <Card>
            <CardHeader>
              <CardTitle>Form Fields & Validations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Product SKU Code"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                helperText="Unique uppercase identifier for barcode/RFID tracking"
                required
              />

              <Input
                label="Search Warehouse Inventory"
                placeholder="Enter serial number or keyword..."
                leftIcon={<Package className="w-4 h-4" />}
              />

              <Input
                label="Invalid Input Example"
                value="Invalid Price Value"
                error="Price must be a positive number in INR"
              />

              <Select label="Equipment Category" required>
                <option>Point of Sale (POS) Terminals</option>
                <option>Barcode & QR Scanners</option>
                <option>RFID Tags & Smart Readers</option>
                <option>Inventory Counting Scales</option>
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Interactive Elements & Tooltips</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <p className="text-xs text-slate-500 mb-2">Hover to inspect tooltips:</p>
                <div className="flex gap-4">
                  <Tooltip content="GST Invoicing is automatically calculated at 18%">
                    <Button variant="outline" size="sm" leftIcon={<Info className="w-4 h-4" />}>
                      GST Policy Info
                    </Button>
                  </Tooltip>
                  <Tooltip content="EWMA 14-day exponential demand forecast">
                    <Button variant="subtle" size="sm">
                      ML Forecasting
                    </Button>
                  </Tooltip>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-500 mb-2">Dropdown menu:</p>
                <Dropdown
                  trigger={
                    <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                      Quick Actions Menu
                    </Button>
                  }
                  items={[
                    { label: 'Download GST Invoice', icon: <Download className="w-4 h-4" />, onClick: () => toast.info('Invoice downloaded') },
                    { label: 'Batch Reorder Products', icon: <Plus className="w-4 h-4" />, onClick: () => toast.success('Reorder queued') },
                    { divider: true, label: '' },
                    { label: 'Deactivate Listing', icon: <Trash2 className="w-4 h-4" />, danger: true, onClick: () => toast.error('Listing deactivated') },
                  ]}
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-500 mb-2">Toast trigger test:</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="xs" variant="primary" onClick={() => toast.success('Product added to order cart!')}>
                    Success Toast
                  </Button>
                  <Button size="xs" variant="danger" onClick={() => toast.error('Inventory allocation failed!')}>
                    Error Toast
                  </Button>
                  <Button size="xs" variant="secondary" onClick={() => toast.warning('Stock level below threshold')}>
                    Warning Toast
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* SECTION 3: Cards & Elevation */}
      {activeTab === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
          <Card hover>
            <CardHeader>
              <CardTitle>Subtle Card Elevation</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-500 leading-relaxed">
                Cards feature 12px border radius, 1px border in low-contrast neutrals, and interactive hover lift.
              </p>
            </CardContent>
            <CardFooter>
              <span>150ms ease-out</span>
              <Button size="xs" variant="ghost">Learn More →</Button>
            </CardFooter>
          </Card>

          <Card hover>
            <CardHeader>
              <CardTitle>INR Currency Grouping</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-2xl font-bold font-mono text-indigo-600 dark:text-indigo-400">
                {formatINR(124500)}
              </div>
              <p className="text-xs text-slate-500">
                Compact notation: <span className="font-semibold text-slate-900 dark:text-slate-100">{formatCompactINR(88800302)}</span>
              </p>
            </CardContent>
            <CardFooter>
              <span>Milestone 3 Revenue Verified</span>
            </CardFooter>
          </Card>

          <CardSkeleton />
        </div>
      )}

      {/* SECTION 4: Dialogs */}
      {activeTab === 'dialogs' && (
        <div className="space-y-6 animate-fade-in">
          <Card>
            <CardHeader>
              <CardTitle>Overlay Modals & Slide-over Drawers</CardTitle>
              <CardDescription>Accessible dialogs with backdrop blur, escape key dismiss, and focus trapping.</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-4">
              <Button variant="primary" onClick={() => setIsModalOpen(true)}>
                Open Confirmation Modal
              </Button>
              <Button variant="outline" onClick={() => setIsDrawerOpen(true)}>
                Open Slide-over Drawer
              </Button>
            </CardContent>
          </Card>

          <Modal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            title="Approve Vendor Onboarding"
            description="Authorize this vendor account to list commercial retail electronics."
            footer={
              <>
                <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    toast.success('Vendor profile approved successfully');
                    setIsModalOpen(false);
                  }}
                >
                  Confirm Approval
                </Button>
              </>
            }
          >
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Upon approval, the vendor will immediately gain access to their scoped analytics dashboard, inventory forecasting engine, and product catalog publishing tools.
            </p>
          </Modal>

          <Drawer
            isOpen={isDrawerOpen}
            onClose={() => setIsDrawerOpen(false)}
            title="B2B Order Cart Drawer"
            description="Slide-over cart preview with instant quantity adjustments."
            footer={
              <Button fullWidth variant="primary" onClick={() => setIsDrawerOpen(false)}>
                Proceed to Checkout ({formatINR(73499)})
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">Enterprise Touch POS Station</h4>
                  <p className="text-[11px] text-slate-500 font-mono">1 x {formatINR(54999)}</p>
                </div>
                <Badge variant="success">In Stock</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">Rugged Barcode Scanner</h4>
                  <p className="text-[11px] text-slate-500 font-mono">1 x {formatINR(18500)}</p>
                </div>
                <Badge variant="warning">Low Stock</Badge>
              </div>
            </div>
          </Drawer>
        </div>
      )}

      {/* SECTION 5: Data Table */}
      {activeTab === 'table' && (
        <div className="space-y-6 animate-fade-in">
          <Card>
            <CardHeader>
              <CardTitle>Enterprise Data Table Primitive</CardTitle>
              <CardDescription>
                Searchable, sortable, paginated, column-configurable data grid with CSV export and batch selection.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={columns}
                data={sampleData}
                keyExtractor={(r) => r.id}
                selectable
                selectedKeys={selectedKeys}
                onSelectionChange={setSelectedKeys}
                exportFilename="shopsense-styleguide-inventory.csv"
                bulkActions={
                  <Button
                    size="xs"
                    variant="danger"
                    onClick={() => {
                      toast.info(`Triggered bulk action on ${selectedKeys.length} items`);
                    }}
                  >
                    Action on {selectedKeys.length} items
                  </Button>
                }
              />
            </CardContent>
          </Card>

          <EmptyState
            title="Empty State Showcase"
            description="Rendered when data filters return zero records or an empty database collection."
            actionLabel="Reset Search Filters"
            onAction={() => toast.info('Filters cleared')}
            secondaryActionLabel="Explore Full Catalog"
            onSecondaryAction={() => {}}
          />
        </div>
      )}
    </div>
  );
};
