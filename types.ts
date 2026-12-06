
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
  page: PageType | string;
  QuantiteStock: number;
  Situation: ProductSituation;
  QuantiteInitiale?: number;
  clientChantier?: string;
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
  clientChantier?: string;
  timestamp?: string;
}

export interface ValidOfItem {
  of: string;
  description?: string;
  statut?: string;
  client?: string;
  codeBarre?: string;
  cChantier?: string;
  qte?: number | string;
}

export interface OfValidationResult {
  valid: boolean;
  message?: string;
  ofDetails?: ValidOfItem;
}

export interface ApiResponse {
  success: boolean;
  message: string;
  nom?: string;
  savedOF?: string;
  data?: RecentRecord[];
  ofValidation?: OfValidationResult;
}
