export interface SeedMobileSpec {
  brandSlug: string;
  modelName: string;
  ramOptions: string[];
  storageOptions: string[];
  specifications: string;
}

export const MOBILE_SPECS: SeedMobileSpec[] = [
  {
    brandSlug: "apple",
    modelName: "iPhone 11",
    ramOptions: ["4GB"],
    storageOptions: ["64GB", "128GB", "256GB"],
    specifications:
      'Display: 6.1" Liquid Retina IPS LCD\nChip: Apple A13 Bionic\nCamera: Dual 12MP + 12MP\nBattery: 3110mAh',
  },
  {
    brandSlug: "apple",
    modelName: "iPhone 13",
    ramOptions: ["4GB"],
    storageOptions: ["128GB", "256GB", "512GB"],
    specifications:
      'Display: 6.1" Super Retina XDR OLED\nChip: Apple A15 Bionic\nCamera: Dual 12MP + 12MP\nBattery: 3240mAh',
  },
  {
    brandSlug: "apple",
    modelName: "iPhone 15 Pro",
    ramOptions: ["8GB"],
    storageOptions: ["128GB", "256GB", "512GB", "1TB"],
    specifications:
      'Display: 6.1" LTPO Super Retina XDR OLED 120Hz\nChip: Apple A17 Pro\nCamera: 48MP + 12MP + 12MP\nBattery: 3274mAh',
  },
  {
    brandSlug: "samsung",
    modelName: "Galaxy M34 5G",
    ramOptions: ["6GB", "8GB"],
    storageOptions: ["128GB"],
    specifications:
      'Display: 6.5" Super AMOLED 120Hz\nChip: Exynos 1280\nCamera: 50MP OIS + 8MP + 2MP\nBattery: 6000mAh',
  },
  {
    brandSlug: "samsung",
    modelName: "Galaxy A15 5G",
    ramOptions: ["6GB", "8GB"],
    storageOptions: ["128GB", "256GB"],
    specifications:
      'Display: 6.5" Super AMOLED 90Hz\nChip: MediaTek Dimensity 6100+\nCamera: 50MP + 5MP + 2MP\nBattery: 5000mAh',
  },
  {
    brandSlug: "xiaomi",
    modelName: "Redmi 12C",
    ramOptions: ["4GB", "6GB"],
    storageOptions: ["64GB", "128GB"],
    specifications:
      'Display: 6.71" HD+ IPS\nChip: MediaTek Helio G85\nCamera: 50MP\nBattery: 5000mAh',
  },
  {
    brandSlug: "xiaomi",
    modelName: "Redmi Note 12",
    ramOptions: ["6GB", "8GB"],
    storageOptions: ["64GB", "128GB"],
    specifications:
      'Display: 6.67" FHD+ AMOLED 120Hz\nChip: Snapdragon 685\nCamera: 50MP + 8MP + 2MP\nBattery: 5000mAh',
  },
  {
    brandSlug: "oneplus",
    modelName: "Nord CE 3 Lite 5G",
    ramOptions: ["8GB"],
    storageOptions: ["128GB", "256GB"],
    specifications:
      'Display: 6.72" FHD+ 120Hz\nChip: Snapdragon 695 5G\nCamera: 108MP + 2MP + 2MP\nBattery: 5000mAh',
  },
  {
    brandSlug: "motorola",
    modelName: "Moto G54 5G",
    ramOptions: ["8GB", "12GB"],
    storageOptions: ["128GB", "256GB"],
    specifications:
      'Display: 6.5" FHD+ 120Hz\nChip: MediaTek Dimensity 7020\nCamera: 50MP OIS + 8MP\nBattery: 6000mAh',
  },
  {
    brandSlug: "realme",
    modelName: "Narzo 60 5G",
    ramOptions: ["8GB"],
    storageOptions: ["128GB", "256GB"],
    specifications:
      'Display: 6.43" Super AMOLED 90Hz\nChip: MediaTek Dimensity 6020\nCamera: 64MP + 2MP\nBattery: 5000mAh',
  },
  {
    brandSlug: "vivo",
    modelName: "Vivo T2 5G",
    ramOptions: ["6GB", "8GB"],
    storageOptions: ["128GB"],
    specifications:
      'Display: 6.38" AMOLED 90Hz\nChip: Snapdragon 695 5G\nCamera: 64MP OIS + 2MP\nBattery: 4500mAh',
  },
  {
    brandSlug: "oppo",
    modelName: "Oppo A79 5G",
    ramOptions: ["8GB"],
    storageOptions: ["128GB"],
    specifications:
      'Display: 6.72" FHD+ 90Hz\nChip: MediaTek Dimensity 6020\nCamera: 50MP + 2MP\nBattery: 5000mAh',
  },
  {
    brandSlug: "google-pixel",
    modelName: "Pixel 6a",
    ramOptions: ["6GB"],
    storageOptions: ["128GB"],
    specifications:
      'Display: 6.1" OLED\nChip: Google Tensor\nCamera: 12.2MP + 12MP\nBattery: 4410mAh',
  },
];
