export interface Person {
  id: string;
  name: string;
  firstName: string;
  address: string;
  phone: string;
  email?: string;
  group: string;
  family?: string;
  lat: number;
  lng: number;
}

export type GroupType = 'Quinta do Portal' | 'Rincão' | 'Salão do Reino' | 'Não designado' | 'Todos';
