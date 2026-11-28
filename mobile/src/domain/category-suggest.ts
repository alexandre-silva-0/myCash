import { CATEGORY_COLORS } from '@/theme';

/** Sugere um ícone pelo nome digitado (ex.: "Academia" -> haltere). */
const RULES: [RegExp, string][] = [
  [/pet|cachorr|gato|ra[çc][ãa]o|veterin/, 'paw'],
  [/mercad|supermerc|feira|hortifr/, 'cart-outline'],
  [/restaur|ifood|lanche|delivery|almo[çc]o|jantar/, 'silverware-fork-knife'],
  [/pizza/, 'pizza'],
  [/caf[ée]|padaria/, 'coffee-outline'],
  [/bar\b|cerveja|bebida/, 'glass-mug-variant'],
  [/farm[áa]cia|rem[ée]dio/, 'pill'],
  [/m[ée]dic|consulta|plano de sa[úu]de|hospital|exame/, 'medical-bag'],
  [/dentist/, 'tooth-outline'],
  [/academia|gin[áa]stica|esporte|crossfit/, 'dumbbell'],
  [/sal[ãa]o|cabel|barbe|est[ée]tica|unha/, 'content-cut'],
  [/uber|99|t[áa]xi/, 'taxi'],
  [/gasolina|combust|posto|etanol/, 'gas-station-outline'],
  [/estacion/, 'parking'],
  [/carro|ve[íi]culo|ipva|oficina|mec[âa]nic/, 'car-outline'],
  [/moto/, 'motorbike'],
  [/[ôo]nibus|metr[ôo]|transporte/, 'bus'],
  [/viage|passage|hotel|f[ée]rias/, 'airplane'],
  [/luz|energia|eletric/, 'lightning-bolt-outline'],
  [/[áa]gua|saneamento/, 'water-outline'],
  [/internet|wi-?fi/, 'wifi'],
  [/celular|telefone/, 'cellphone'],
  [/streaming|netflix|tv|assinatura/, 'television-classic'],
  [/aluguel|condom[íi]nio|casa|moradia|iptu/, 'home-outline'],
  [/m[óo]ve|decora/, 'sofa-outline'],
  [/roupa|vestu[áa]rio|sapato|cal[çc]ado/, 'tshirt-crew-outline'],
  [/presente/, 'gift-outline'],
  [/festa|anivers/, 'party-popper'],
  [/cinema|filme|show|ingresso/, 'ticket-outline'],
  [/jogo|game/, 'gamepad-variant-outline'],
  [/m[úu]sica/, 'music-note'],
  [/escola|faculdade|curso|mensalidade/, 'school-outline'],
  [/livro/, 'book-open-variant'],
  [/beb[êe]|filh|crian[çc]a|fralda/, 'baby-face-outline'],
  [/igreja|d[íi]zimo|doa[çc]/, 'hand-heart-outline'],
  [/seguro/, 'shield-check-outline'],
  [/imposto|taxa|tribut|ir\b/, 'file-document-outline'],
  [/cart[ãa]o|fatura/, 'credit-card-outline'],
  [/investiment|a[çc][õo]es|tesouro|cdb/, 'chart-line'],
  [/poupan[çc]a|reserva/, 'piggy-bank-outline'],
  [/empr[ée]stimo|financiamento|banco/, 'bank-outline'],
  [/sal[áa]rio|pagamento|holerite/, 'cash-multiple'],
  [/freela|projeto|servi[çc]o/, 'laptop'],
  [/b[ôo]nus|pr[êe]mio|13/, 'cash-plus'],
  [/reembols|estorno|devolu/, 'cash-refund'],
  [/venda|loja/, 'store-outline'],
  [/aluguel recebido|renda/, 'home-city-outline'],
];

export function suggestIcon(name: string): string | null {
  const n = name.toLocaleLowerCase('pt-BR');
  return RULES.find(([re]) => re.test(n))?.[1] ?? null;
}

/** Primeira cor da paleta que ainda não foi usada (ou a próxima na ordem). */
export function suggestColor(used: string[]): string {
  const set = new Set(used.map((c) => c.toUpperCase()));
  return CATEGORY_COLORS.find((c) => !set.has(c.toUpperCase())) ?? CATEGORY_COLORS[used.length % CATEGORY_COLORS.length]!;
}
