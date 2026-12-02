export const PERMISSIONS = {
  VIEW_DASHBOARD: "view_dashboard",
  MANAGE_PRODUCTS: "manage_products",
  ADD_PRODUCTS: "add_products",
  EDIT_PRODUCTS: "edit_products",
  DELETE_PRODUCTS: "delete_products",
  VIEW_PURCHASE_PRICES: "view_purchase_prices",
  VIEW_PROFIT_MARGINS: "view_profit_margins",
  MANAGE_INVENTORY: "manage_inventory",
  VIEW_IMEI: "view_imei",
  VIEW_ORDERS: "view_orders",
  EDIT_ORDERS: "edit_orders",
  PROCESS_REFUNDS: "process_refunds",
  MANAGE_CUSTOMERS: "manage_customers",
  VIEW_CUSTOMER_PHONES: "view_customer_phones",
  MANAGE_ENQUIRIES: "manage_enquiries",
  MANAGE_DELIVERIES: "manage_deliveries",
  VIEW_ALL_DELIVERIES: "view_all_deliveries",
  MANAGE_REVIEWS: "manage_reviews",
  MANAGE_COUPONS: "manage_coupons",
  VIEW_ANALYTICS: "view_analytics",
  VIEW_FINANCIAL_REPORTS: "view_financial_reports",
  MANAGE_EMPLOYEES: "manage_employees",
  MANAGE_ROLES: "manage_roles",
  MANAGE_SETTINGS: "manage_settings",
  VIEW_ACTIVITY_LOGS: "view_activity_logs",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSION_ITEMS: Array<{
  key: PermissionKey;
  label: string;
  group: string;
  description: string;
}> = [
  { key: PERMISSIONS.VIEW_DASHBOARD, label: "View Dashboard", group: "Dashboard", description: "Access admin overview and KPI cards" },
  { key: PERMISSIONS.MANAGE_PRODUCTS, label: "Manage Products", group: "Products", description: "Publish, archive, and organize products" },
  { key: PERMISSIONS.ADD_PRODUCTS, label: "Add Products", group: "Products", description: "Create new product listings" },
  { key: PERMISSIONS.EDIT_PRODUCTS, label: "Edit Products", group: "Products", description: "Update product details, specs, and condition reports" },
  { key: PERMISSIONS.DELETE_PRODUCTS, label: "Delete Products", group: "Products", description: "Permanently remove products" },
  { key: PERMISSIONS.VIEW_PURCHASE_PRICES, label: "View Purchase Prices", group: "Financials", description: "See internal cost price and supplier cost" },
  { key: PERMISSIONS.VIEW_PROFIT_MARGINS, label: "View Profit Margins", group: "Financials", description: "See per-device and report profit margins" },
  { key: PERMISSIONS.MANAGE_INVENTORY, label: "Manage Inventory", group: "Inventory", description: "Add units, adjust stock, and mark damaged/returned" },
  { key: PERMISSIONS.VIEW_IMEI, label: "View IMEI & Serials", group: "Inventory", description: "Access private device IMEI and serial numbers" },
  { key: PERMISSIONS.VIEW_ORDERS, label: "View Orders", group: "Orders", description: "Inspect customer orders and invoices" },
  { key: PERMISSIONS.EDIT_ORDERS, label: "Edit Orders", group: "Orders", description: "Update order status, assign staff, and add notes" },
  { key: PERMISSIONS.PROCESS_REFUNDS, label: "Process Refunds & Returns", group: "Orders", description: "Approve returns and record refunds" },
  { key: PERMISSIONS.MANAGE_CUSTOMERS, label: "Manage Customers", group: "Customers", description: "View and update customer profiles, tags, and notes" },
  { key: PERMISSIONS.VIEW_CUSTOMER_PHONES, label: "View Customer Phones", group: "Customers", description: "See unmasked customer phone numbers & emails" },
  { key: PERMISSIONS.MANAGE_ENQUIRIES, label: "Manage Enquiries", group: "CRM", description: "Handle leads, follow-ups, and enquiry statuses" },
  { key: PERMISSIONS.MANAGE_DELIVERIES, label: "Manage Deliveries", group: "Delivery", description: "Update delivery status and upload delivery proof" },
  { key: PERMISSIONS.VIEW_ALL_DELIVERIES, label: "View All Deliveries", group: "Delivery", description: "View deliveries across all staff (otherwise assigned only)" },
  { key: PERMISSIONS.MANAGE_REVIEWS, label: "Manage Reviews", group: "Storefront", description: "Approve, reject, flag, and reply to reviews" },
  { key: PERMISSIONS.MANAGE_COUPONS, label: "Manage Coupons", group: "Storefront", description: "Create and toggle promotional coupon codes" },
  { key: PERMISSIONS.VIEW_ANALYTICS, label: "View Analytics", group: "Reports", description: "View operational and sales charts" },
  { key: PERMISSIONS.VIEW_FINANCIAL_REPORTS, label: "View Financial Reports", group: "Reports", description: "Export revenue and profit statements" },
  { key: PERMISSIONS.MANAGE_EMPLOYEES, label: "Manage Employees", group: "Team", description: "Create, edit, activate/deactivate staff accounts" },
  { key: PERMISSIONS.MANAGE_ROLES, label: "Manage Roles", group: "Team", description: "Create custom roles and edit role permission templates" },
  { key: PERMISSIONS.MANAGE_SETTINGS, label: "Manage Website Settings", group: "Settings", description: "Update branding, policies, banners, and shipping rules" },
  { key: PERMISSIONS.VIEW_ACTIVITY_LOGS, label: "View Activity Logs", group: "Security", description: "Audit employee actions across the system" },
];

export const ALL_PERMISSIONS: PermissionKey[] = ALL_PERMISSION_ITEMS.map((p) => p.key);

export const DEFAULT_ROLES: Array<{
  name: string;
  displayName: string;
  description: string;
  isSystem: boolean;
  permissions: PermissionKey[];
}> = [
  {
    name: "SUPER_ADMIN",
    displayName: "Super Admin",
    description: "Broad administrative access across catalog, orders, CRM, and operations (controlled by Owners).",
    isSystem: true,
    permissions: ALL_PERMISSIONS.filter(
      (p) => p !== PERMISSIONS.MANAGE_ROLES && p !== PERMISSIONS.VIEW_FINANCIAL_REPORTS
    ),
  },
  {
    name: "PRODUCT_MANAGER",
    displayName: "Product Manager",
    description: "Add/edit products, upload photos, enter inspection reports, and manage stock.",
    isSystem: true,
    permissions: [
      PERMISSIONS.VIEW_DASHBOARD,
      PERMISSIONS.MANAGE_PRODUCTS,
      PERMISSIONS.ADD_PRODUCTS,
      PERMISSIONS.EDIT_PRODUCTS,
      PERMISSIONS.MANAGE_INVENTORY,
      PERMISSIONS.VIEW_IMEI,
    ],
  },
  {
    name: "SALES_EXECUTIVE",
    displayName: "Sales Executive",
    description: "Handle customer enquiries, follow-ups, and create assisted sales orders.",
    isSystem: true,
    permissions: [
      PERMISSIONS.VIEW_DASHBOARD,
      PERMISSIONS.MANAGE_ENQUIRIES,
      PERMISSIONS.VIEW_ORDERS,
      PERMISSIONS.MANAGE_CUSTOMERS,
      PERMISSIONS.VIEW_CUSTOMER_PHONES,
    ],
  },
  {
    name: "ORDER_MANAGER",
    displayName: "Order Manager",
    description: "Process customer orders, update order status, and assign deliveries.",
    isSystem: true,
    permissions: [
      PERMISSIONS.VIEW_DASHBOARD,
      PERMISSIONS.VIEW_ORDERS,
      PERMISSIONS.EDIT_ORDERS,
      PERMISSIONS.MANAGE_DELIVERIES,
      PERMISSIONS.VIEW_ALL_DELIVERIES,
      PERMISSIONS.VIEW_CUSTOMER_PHONES,
    ],
  },
  {
    name: "DELIVERY_STAFF",
    displayName: "Delivery Staff",
    description: "View assigned deliveries, update delivery progress, and upload proof.",
    isSystem: true,
    permissions: [
      PERMISSIONS.VIEW_DASHBOARD,
      PERMISSIONS.MANAGE_DELIVERIES,
      PERMISSIONS.VIEW_CUSTOMER_PHONES,
    ],
  },
  {
    name: "SUPPORT_STAFF",
    displayName: "Support Staff",
    description: "Manage customer support enquiries, returns, and reviews.",
    isSystem: true,
    permissions: [
      PERMISSIONS.VIEW_DASHBOARD,
      PERMISSIONS.VIEW_ORDERS,
      PERMISSIONS.PROCESS_REFUNDS,
      PERMISSIONS.MANAGE_ENQUIRIES,
      PERMISSIONS.MANAGE_REVIEWS,
      PERMISSIONS.MANAGE_CUSTOMERS,
      PERMISSIONS.VIEW_CUSTOMER_PHONES,
    ],
  },
];

export function resolveEffectivePermissions(input: {
  accountType: "CUSTOMER" | "EMPLOYEE" | "OWNER";
  rolePermissions?: string[];
  extraPermissions?: string[];
  revokedPermissions?: string[];
}): PermissionKey[] {
  if (input.accountType === "OWNER") {
    return [...ALL_PERMISSIONS];
  }
  if (input.accountType !== "EMPLOYEE") {
    return [];
  }
  const set = new Set<string>(input.rolePermissions ?? []);
  for (const p of input.extraPermissions ?? []) {
    set.add(p);
  }
  for (const p of input.revokedPermissions ?? []) {
    set.delete(p);
  }
  return Array.from(set) as PermissionKey[];
}

export function hasPermission(
  permissions: string[],
  accountType: string,
  required: PermissionKey
): boolean {
  if (accountType === "OWNER") return true;
  return permissions.includes(required);
}
