export interface Partner {
  id: number;
  nome: string;
  logo: string;
  ativo: boolean;
}

export interface PartnerInput {
  removerLogo?: boolean;
  nome: string;
  logo: File | null;
  ativo?: boolean;
}
