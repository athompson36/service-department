/**
 * Validation utilities for material and parts data
 */

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validate part data
 */
export function validatePart(data: any): ValidationResult {
  const errors: string[] = [];

  if (!data.name || typeof data.name !== "string" || data.name.trim().length === 0) {
    errors.push("Part name is required");
  }

  if (!data.category || typeof data.category !== "string" || data.category.trim().length === 0) {
    errors.push("Category is required");
  }

  // Validate category against approved list
  const approvedCategories = [
    "Boxes",
    "Conduit",
    "Connectors",
    "Covers",
    "Fittings",
    "Wire & Cable",
    "Breakers & Panels",
    "Hardware",
    "Other",
  ];

  if (data.category && !approvedCategories.includes(data.category)) {
    errors.push(`Category must be one of: ${approvedCategories.join(", ")}`);
  }

  // Validate default unit
  const approvedUnits = ["each", "ft", "lb", "roll", "box", "case", "spool", "other"];
  if (data.defaultUnit && !approvedUnits.includes(data.defaultUnit)) {
    errors.push(`Unit must be one of: ${approvedUnits.join(", ")}`);
  }

  // Validate part number format if provided
  if (data.partNumber && typeof data.partNumber === "string") {
    if (data.partNumber.trim().length === 0) {
      errors.push("Part number cannot be empty if provided");
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate supplier data
 */
export function validateSupplier(data: any): ValidationResult {
  const errors: string[] = [];

  if (!data.name || typeof data.name !== "string" || data.name.trim().length === 0) {
    errors.push("Supplier name is required");
  }

  // At least one contact method should be provided
  if (!data.contactEmail && !data.contactPhone) {
    errors.push("At least one contact method (email or phone) is recommended");
  }

  // Validate email format if provided
  if (data.contactEmail && typeof data.contactEmail === "string") {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(data.contactEmail.trim())) {
      errors.push("Invalid email format");
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate supplier part data
 */
export function validateSupplierPart(data: any): ValidationResult {
  const errors: string[] = [];

  if (!data.partId || typeof data.partId !== "string") {
    errors.push("Part ID is required");
  }

  if (!data.supplierId || typeof data.supplierId !== "string") {
    errors.push("Supplier ID is required");
  }

  if (!data.supplierSku || typeof data.supplierSku !== "string" || data.supplierSku.trim().length === 0) {
    errors.push("Supplier SKU is required");
  }

  // Validate cost if provided
  if (data.lastCost !== undefined && data.lastCost !== null) {
    const cost = parseFloat(data.lastCost.toString());
    if (isNaN(cost) || cost < 0) {
      errors.push("Last cost must be a positive number");
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate job material data
 */
export function validateJobMaterial(data: any): ValidationResult {
  const errors: string[] = [];

  if (!data.partId || typeof data.partId !== "string") {
    errors.push("Part ID is required");
  }

  if (!data.quantity || data.quantity <= 0) {
    errors.push("Quantity must be greater than 0");
  }

  // Validate source
  const validSources = ["TRUCK_STOCK", "PURCHASE_ORDER", "OTHER"];
  if (data.source && !validSources.includes(data.source)) {
    errors.push(`Source must be one of: ${validSources.join(", ")}`);
  }

  // If source is PURCHASE_ORDER, purchaseOrderId should be provided
  if (data.source === "PURCHASE_ORDER" && !data.purchaseOrderId) {
    errors.push("Purchase order ID is required when source is PURCHASE_ORDER");
  }

  // Validate unit cost if provided
  if (data.unitCost !== undefined && data.unitCost !== null) {
    const cost = parseFloat(data.unitCost.toString());
    if (isNaN(cost) || cost < 0) {
      errors.push("Unit cost must be a positive number");
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}










