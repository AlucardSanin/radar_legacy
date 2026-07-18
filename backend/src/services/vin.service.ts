import axios from 'axios';

const NHTSA_BASE_URL = 'https://vpic.nhtsa.dot.gov/api/vehicles';

const ALLOWED_MAKES: string[] = [
  'ACURA',
  'ALFA ROMEO',
  'ASTON MARTIN',
  'ASUNA',
  'AUDI',
  'AVANTI',
  'BENTLEY',
  'BERTONE',
  'BMW',
  'BUGATTI',
  'BUICK',
  'BXR',
  'BYD',
  'CADILLAC',
  'CHEVROLET',
  'CHRYSLER',
  'COBRA CARS',
  'CODA',
  'CRUISE',
  'DAEWOO',
  'DAIHATSU',
  'DATSUN',
  'DELOREAN',
  'DODGE',
  'DONGFENG',
  'EAGLE',
  'FALCON',
  'FALCON MOTORS',
  'FERRARI',
  'FIAT',
  'FORD',
  'GENESIS',
  'GEO',
  'GLICKENHAUS',
  'GMC',
  'HONDA',
  'HYUNDAI',
  'INFINITI',
  'ISUZU',
  'JAC 427',
  'JEEP',
  'JAGUAR',
  'KANDI',
  'KARMA',
  'KIA',
  'LAMBORGHINI',
  'LANCIA',
  'LEXUS',
  'LINCOLN',
  'LOTUS',
  'LUCID',
  'MASERATI',
  'MAZDA',
  'MCLAREN',
  'MERCEDES-BENZ',
  'MERCURY',
  'MINI',
  'MITSUBISHI',
  'MK SPORTSCARS',
  'MOKE',
  'MOSLER',
  'NISSAN',
  'OPEL',
  'PAGANI',
  'PANOZ',
  'PANTHER',
  'PAS',
  'PEUGEOT',
  'PONTIAC',
  'PORSCHE',
  'RENAULT',
  'ROLLS-ROYCE',
  'RS SPIDER',
  'RUF',
  'SAAB',
  'SALEEN',
  'SATURN',
  'SHELBY',
  'SMART',
  'SUBARU',
  'SUZUKI',
  'TESLA',
  'TOYOTA',
  'VOLKSWAGEN',
  'VOLVO',
  'YUGO',
  'ZEEKR',
  'ZOOX'
];

export interface DecodedVehicle {
  brand: string;
  model: string;
  year: string;
}

export const decodeVIN = async (vin: string): Promise<DecodedVehicle | null> => {
  try {
    const response = await axios.get(`${NHTSA_BASE_URL}/DecodeVinValuesExtended/${vin}?format=json`);
    const results = response.data.Results[0];

    if (!results || results.ErrorCode !== '0') {
      return null;
    }

    return {
      brand: results.Make,
      model: results.Model,
      year: results.ModelYear
    };
  } catch (error) {
    console.error('NHTSA API Error:', error);
    return null;
  }
};

export const getModelsForMakeYear = async (make: string, year: string) => {
  try {
    const response = await axios.get(`${NHTSA_BASE_URL}/getmodelsformakeyear/make/${make}/modelyear/${year}?format=json`);
    const results = response.data.Results || [];
    return results.map((item: any) => ({
      name: item.Model_Name,
      id: item.Model_ID
    }));
  } catch (error) {
    console.error('Error fetching models:', error);
    return [];
  }
};

export const getAllMakes = async () => {
  try {
    const response = await axios.get(`${NHTSA_BASE_URL}/GetMakesForVehicleType/car?format=json`);
    const results = response.data.Results || [];

    const sourceMap = new Map<string, number>();
    for (const item of results) {
      const key = String(item.MakeName || '').toUpperCase().trim();
      if (key && !sourceMap.has(key)) {
        sourceMap.set(key, Number(item.MakeID || 0));
      }
    }

    return ALLOWED_MAKES.map((makeName, idx) => ({
      name: makeName,
      // Keep stable ids even when source endpoint misses a brand (e.g., JEEP).
      id: sourceMap.get(makeName) || `manual_${idx + 1}`
    }));
  } catch (error) {
    console.error('Error fetching makes:', error);
    return ALLOWED_MAKES.map((makeName, idx) => ({
      name: makeName,
      id: `manual_${idx + 1}`
    }));
  }
};
