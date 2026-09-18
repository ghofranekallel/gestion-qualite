
export enum PageType {
  LOGIN = 'login',
  DASHBOARD = 'dashboard',
  MUR_RIDEAU = 'murrideau',
  FRAPPE = 'frappe',
  COULDOR = 'couldor',
  COULOUV = 'coulou'
}

export interface User {
  id: string;
  nom: string;
}

export type ProductSituation = 'Reste en stock' | 'Va être livré';

export interface QualityRecord {
  NumOF: string;
  DateOpr: string;
  Nomemploye: string;
  Actions: string;
  IDOperateur: string;
  page: PageType;
  QuantiteStock: number;
  Situation: ProductSituation;
  QuantiteInitiale?: number;
}

export interface RecentRecord {
  id: number;
  of: string;
  date: string;
  employe: string;
  idOperateur?: string;
  action: string;
  quantiteStock?: number;
  situation?: ProductSituation | string;
  timestamp?: string;
}

export interface ApiResponse {
  success: boolean;
  message: string;
  nom?: string;
  savedOF?: string;
  data?: RecentRecord[];
}
