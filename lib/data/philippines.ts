/**
 * Philippines Cities and Provinces with Postal Codes
 * Complete reference for signup form
 */

export interface CityData {
  city: string;
  province: string;
  zipCode: string;
}

export const philippinesCitiesAndProvinces: CityData[] = [
  // METRO MANILA
  { city: "Manila", province: "NCR", zipCode: "1000" },
  { city: "Quezon City", province: "NCR", zipCode: "1100" },
  { city: "Makati", province: "NCR", zipCode: "1200" },
  { city: "Taguig", province: "NCR", zipCode: "1634" },
  { city: "Pasig", province: "NCR", zipCode: "1600" },
  { city: "Caloocan", province: "NCR", zipCode: "1400" },
  { city: "Las Piñas", province: "NCR", zipCode: "1740" },
  { city: "Parañaque", province: "NCR", zipCode: "1700" },
  { city: "Muntinlupa", province: "NCR", zipCode: "1780" },
  { city: "Marikina", province: "NCR", zipCode: "1800" },
  { city: "San Juan", province: "NCR", zipCode: "1500" },
  { city: "Mandaluyong", province: "NCR", zipCode: "1550" },
  { city: "Valenzuela", province: "NCR", zipCode: "1440" },
  { city: "Malabon", province: "NCR", zipCode: "1380" },
  { city: "Navotas", province: "NCR", zipCode: "1450" },

  // CALABARZON
  { city: "Tagaytay", province: "Cavite", zipCode: "4120" },
  { city: "Kawit", province: "Cavite", zipCode: "4117" },
  { city: "Imus", province: "Cavite", zipCode: "4103" },
  { city: "Bacoor", province: "Cavite", zipCode: "4102" },
  { city: "Dasmariñas", province: "Cavite", zipCode: "4115" },
  { city: "Cavite City", province: "Cavite", zipCode: "4100" },
  { city: "Rosario", province: "Cavite", zipCode: "4118" },
  { city: "Lemery", province: "Batangas", zipCode: "4202" },
  { city: "Batangas City", province: "Batangas", zipCode: "4200" },
  { city: "Lipa", province: "Batangas", zipCode: "4227" },
  { city: "Tanauan", province: "Batangas", zipCode: "4232" },
  { city: "Lucena", province: "Quezon", zipCode: "4301" },
  { city: "Tayabas", province: "Quezon", zipCode: "4321" },
  { city: "Sariaya", province: "Quezon", zipCode: "4324" },
  { city: "Calauag", province: "Quezon", zipCode: "4327" },

  // MIMAROPA
  { city: "Calapan", province: "Oriental Mindoro", zipCode: "5200" },
  { city: "Roxas", province: "Oriental Mindoro", zipCode: "5207" },
  { city: "Naujan", province: "Oriental Mindoro", zipCode: "5201" },
  { city: "Puerto Princesa", province: "Palawan", zipCode: "5300" },
  { city: "Coron", province: "Palawan", zipCode: "5316" },
  { city: "El Nido", province: "Palawan", zipCode: "5313" },

  // BICOL
  { city: "Naga", province: "Camarines Sur", zipCode: "4400" },
  { city: "Iriga", province: "Camarines Sur", zipCode: "4433" },
  { city: "Legazpi", province: "Albay", zipCode: "4500" },
  { city: "Tabaco", province: "Albay", zipCode: "4511" },
  { city: "Sorsogon City", province: "Sorsogon", zipCode: "4700" },
  { city: "Masbate City", province: "Masbate", zipCode: "5800" },

  // VISAYAS
  { city: "Cebu City", province: "Cebu", zipCode: "6000" },
  { city: "Mandaue", province: "Cebu", zipCode: "6014" },
  { city: "Lapu-Lapu", province: "Cebu", zipCode: "6015" },
  { city: "Talisay", province: "Cebu", zipCode: "6200" },
  { city: "Bacolod", province: "Negros Occidental", zipCode: "6100" },
  { city: "Silay", province: "Negros Occidental", zipCode: "6129" },
  { city: "Kabankalan", province: "Negros Occidental", zipCode: "6136" },
  { city: "Dumaguete", province: "Negros Oriental", zipCode: "6200" },
  { city: "Bayawan", province: "Negros Oriental", zipCode: "6211" },
  { city: "Iloilo City", province: "Iloilo", zipCode: "5000" },
  { city: "Passi", province: "Iloilo", zipCode: "5033" },
  { city: "Oton", province: "Iloilo", zipCode: "5018" },
  { city: "Kalibo", province: "Aklan", zipCode: "5600" },
  { city: "Caticlan", province: "Aklan", zipCode: "5609" },
  { city: "Roxas", province: "Capiz", zipCode: "5800" },
  { city: "Antique", province: "Antique", zipCode: "5700" },

  // MINDANAO - NORTHERN
  { city: "Cagayan de Oro", province: "Misamis Oriental", zipCode: "9000" },
  { city: "Gingoog", province: "Misamis Oriental", zipCode: "9007" },
  { city: "Ozamiz", province: "Misamis Occidental", zipCode: "8800" },
  { city: "Dipolog", province: "Zamboanga del Norte", zipCode: "7100" },
  { city: "Zamboanga", province: "Zamboanga del Sur", zipCode: "7000" },
  { city: "Pagadian", province: "Zamboanga del Sur", zipCode: "7016" },

  // MINDANAO - CENTRAL
  { city: "Davao City", province: "Davao del Sur", zipCode: "8000" },
  { city: "Tagum", province: "Davao del Norte", zipCode: "8100" },
  { city: "Panabo", province: "Davao del Norte", zipCode: "8105" },
  { city: "Mati", province: "Davao Oriental", zipCode: "8200" },

  // SOCCSKSARGEN
  { city: "General Santos", province: "South Cotabato", zipCode: "9500" },
  { city: "Koronadal", province: "South Cotabato", zipCode: "9506" },
  { city: "Isulan", province: "Sultan Kudarat", zipCode: "9800" },

  // CARAGA
  { city: "Butuan", province: "Agusan del Norte", zipCode: "8100" },
  { city: "Tandag", province: "Surigao del Sur", zipCode: "8300" },
  { city: "Surigao", province: "Surigao del Norte", zipCode: "8400" },

  // REGION I - Ilocos
  { city: "San Fernando", province: "La Union", zipCode: "2500" },
  { city: "Laoag", province: "Ilocos Norte", zipCode: "2900" },
  { city: "Vigan", province: "Ilocos Sur", zipCode: "2700" },
  { city: "Dagupan", province: "Pangasinan", zipCode: "2400" },
  { city: "Cabanatuan", province: "Nueva Ecija", zipCode: "3100" },

  // CAGAYAN VALLEY
  { city: "Tuguegarao", province: "Cagayan", zipCode: "3500" },
  { city: "Santiago", province: "Isabela", zipCode: "3311" },
  { city: "Bayombong", province: "Nueva Vizcaya", zipCode: "3700" },
  { city: "Bambang", province: "Ifugao", zipCode: "3600" },

  // CORDILLERA
  { city: "Baguio", province: "Benguet", zipCode: "2600" },
  { city: "Bontoc", province: "Mountain Province", zipCode: "2626" },
  { city: "Tabuk", province: "Kalinga", zipCode: "3300" },

  // CENTRAL LUZON
  { city: "Angeles", province: "Pampanga", zipCode: "2009" },
  { city: "San Fernando", province: "Pampanga", zipCode: "2000" },
  { city: "Cabanatuan", province: "Nueva Ecija", zipCode: "3100" },

  // CALABARZON
  { city: "Sta. Rosa", province: "Laguna", zipCode: "4026" },
  { city: "Calamba", province: "Laguna", zipCode: "4027" },
  { city: "Biñan", province: "Laguna", zipCode: "4024" },
  { city: "Los Baños", province: "Laguna", zipCode: "4030" },

  // MIMAROPA
  { city: "San Juan", province: "Batanggas", zipCode: "4250" },
];

/**
 * Get unique provinces from the list
 */
export function getProvinces(): string[] {
  const provinceSet = new Set(philippinesCitiesAndProvinces.map((item) => item.province));
  return Array.from(provinceSet).sort();
}

/**
 * Get cities for a specific province
 */
export function getCitiesByProvince(province: string): string[] {
  return philippinesCitiesAndProvinces
    .filter((item) => item.province === province)
    .map((item) => item.city)
    .sort();
}

/**
 * Get zip code for a specific city
 */
export function getZipCodeByCity(city: string): string {
  const found = philippinesCitiesAndProvinces.find((item) => item.city === city);
  return found?.zipCode || "";
}

/**
 * Get province for a specific city
 */
export function getProvinceByCity(city: string): string {
  const found = philippinesCitiesAndProvinces.find((item) => item.city === city);
  return found?.province || "";
}
