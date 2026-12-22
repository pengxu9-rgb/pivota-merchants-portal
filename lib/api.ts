import axios from 'axios';
import { API_CONFIG } from './config';
import { stripAuthFromError } from './api-error';

const API_BASE_URL = API_CONFIG.BASE_URL;

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

function normalizeEmail(value?: string) {
  return (value || '').trim().toLowerCase();
}

// Add auth token to requests if available
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token =
      localStorage.getItem('merchant_token') || localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Strip the bearer token from request errors before callers log them (lib/api-error).
apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(stripAuthFromError(error)),
);

export const onboardingApi = {
  register: async (data: any) => {
    const response = await apiClient.post('/merchant/onboarding/register', {
      ...data,
      contact_email: normalizeEmail(data?.contact_email),
    });
    return response.data;
  },

  submitKYC: async (merchantId: string, documents: any) => {
    const payload = {
      merchant_id: merchantId,
      documents: documents
    };
    const response = await apiClient.post('/merchant/onboarding/kyc/upload', payload);
    return response.data;
  },

  uploadDocuments: async (merchantId: string, files: File[]) => {
    // Convert files to metadata (we don't have real file storage yet)
    const documentsData: any = {};
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      documentsData[`document_${i + 1}`] = {
        filename: file.name,
        size: file.size,
        type: file.type,
        uploaded_at: new Date().toISOString()
      };
    }
    
    const payload = {
      merchant_id: merchantId,
      documents: documentsData
    };
    const response = await apiClient.post('/merchant/onboarding/kyc/upload', payload);
    return response.data;
  },

  setupPSP: async (merchantId: string, pspType: string, apiKey: string, additionalData?: any) => {
    const payload = {
      merchant_id: merchantId,
      psp_type: pspType,
      api_key: apiKey,
      ...additionalData
    };
    const response = await apiClient.post('/merchant/onboarding/setup-psp', payload);
    return response.data;
  },

  getDetails: async (merchantId: string) => {
    const response = await apiClient.get(`/merchant/onboarding/details/${merchantId}`);
    return response.data;
  },

  issueApiKey: async (merchantId: string) => {
    const response = await apiClient.post(`/merchant/onboarding/api-key/${merchantId}`);
    return response.data;
  },

  redeemInviteToken: async (token: string) => {
    const response = await apiClient.post('/api/onboarding/redeem-invite-token', { token });
    return response.data;
  },
};

export const integrationsApi = {
  startShopifyOAuth: async (merchantId: string, shopDomain: string) => {
    const response = await apiClient.get('/integrations/shopify/oauth/start', {
      params: {
        merchant_id: merchantId,
        shop: shopDomain
      }
    });
    return response.data;
  },

  connectShopify: async (
    merchantId: string,
    shopDomain: string,
    clientId: string,
    clientSecret: string,
    storeName?: string
  ) => {
    const response = await apiClient.post('/integrations/shopify/connect', {
      merchant_id: merchantId,
      shop_domain: shopDomain,
      client_id: clientId,
      client_secret: clientSecret,
      store_name: storeName
    });
    return response.data;
  },

  connectWix: async (merchantId: string, data: any) => {
    const response = await apiClient.post(`/integrations/wix/connect/${merchantId}`, data);
    return response.data;
  }
};

export default apiClient;
