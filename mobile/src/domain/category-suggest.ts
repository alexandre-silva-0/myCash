import { CATEGORY_COLORS } from '@/theme';

/**
 * Sugere um ícone pelo nome digitado (ex.: "Academia", "Gym" ou "Gimnasio" -> haltere).
 * Cada regra reúne palavras em português, inglês e espanhol.
 */
const RULES: [RegExp, string][] = [
  [/pet|cachorr|gato|ra[çc][ãa]o|veterin|\bdog|\bcat\b|perro|mascota/, 'paw'],
  [/mercad|supermerc|feira|hortifr|grocer|supermarket/, 'cart-outline'],
  [/restaur|ifood|lanche|delivery|almo[çc]o|jantar|dining|lunch|dinner|comida|cena/, 'silverware-fork-knife'],
  [/pizza/, 'pizza'],
  [/caf[ée]|padaria|coffee|bakery|panader/, 'coffee-outline'],
  [/bar\b|cerveja|bebida|beer|drinks?\b|cerveza/, 'glass-mug-variant'],
  [/farm[áa]cia|rem[ée]dio|pharmac|medicine|medicamento/, 'pill'],
  [/m[ée]dic|consulta|plano de sa[úu]de|hospital|exame|doctor|health insurance|seguro m[ée]dico/, 'medical-bag'],
  [/dentist/, 'tooth-outline'],
  [/academia|gin[áa]stica|esporte|crossfit|\bgym|fitness|gimnasio|deporte/, 'dumbbell'],
  [/sal[ãa]o|cabel|barbe|est[ée]tica|unha|hair|peluquer|beauty|belleza/, 'content-cut'],
  [/uber|99|t[áa]xi|cab\b/, 'taxi'],
  [/gasolina|combust|posto|etanol|\bgas\b|fuel|petrol|nafta/, 'gas-station-outline'],
  [/estacion|parking/, 'parking'],
  [/carro|ve[íi]culo|ipva|oficina|mec[âa]nic|\bcar\b|coche|auto\b/, 'car-outline'],
  [/moto/, 'motorbike'],
  [/[ôo]nibus|metr[ôo]|transporte|\bbus\b|subway|transit|colectivo/, 'bus'],
  [/viage|passage|hotel|f[ée]rias|travel|trip|flight|vacation|vuelo|vacacion/, 'airplane'],
  [/luz|energia|eletric|electric|power bill|electricidad/, 'lightning-bolt-outline'],
  [/[áa]gua|saneamento|water/, 'water-outline'],
  [/internet|wi-?fi/, 'wifi'],
  [/celular|telefone|phone|tel[ée]fono|m[óo]vil/, 'cellphone'],
  [/streaming|netflix|tv|assinatura|subscription|suscripci/, 'television-classic'],
  [/aluguel|condom[íi]nio|casa|moradia|iptu|\brent\b|housing|home|alquiler|vivienda/, 'home-outline'],
  [/m[óo]ve|decora|furniture|mueble/, 'sofa-outline'],
  [/roupa|vestu[áa]rio|sapato|cal[çc]ado|cloth|shoes|ropa|zapato/, 'tshirt-crew-outline'],
  [/presente|\bgift|regalo/, 'gift-outline'],
  [/festa|anivers|party|birthday|fiesta|cumplea/, 'party-popper'],
  [/cinema|filme|show|ingresso|movie|ticket|cine\b|pel[íi]cula|entrada/, 'ticket-outline'],
  [/jogo|game|juego/, 'gamepad-variant-outline'],
  [/m[úu]sica|music/, 'music-note'],
  [/escola|faculdade|curso|mensalidade|school|college|tuition|course|escuela|universidad/, 'school-outline'],
  [/livro|book|libro/, 'book-open-variant'],
  [/beb[êe]|filh|crian[çc]a|fralda|baby|kids?\b|child|diaper|ni[ñn]o|pa[ñn]al/, 'baby-face-outline'],
  [/igreja|d[íi]zimo|doa[çc]|church|donation|charity|iglesia|donaci/, 'hand-heart-outline'],
  [/seguro|insurance/, 'shield-check-outline'],
  [/imposto|taxa|tribut|ir\b|\btax|impuesto/, 'file-document-outline'],
  [/cart[ãa]o|fatura|credit card|tarjeta/, 'credit-card-outline'],
  [/investiment|a[çc][õo]es|tesouro|cdb|invest|stocks|inversi/, 'chart-line'],
  [/poupan[çc]a|reserva|savings|ahorro/, 'piggy-bank-outline'],
  [/empr[ée]stimo|financiamento|banco|\bloan|mortgage|bank|pr[ée]stamo|hipoteca/, 'bank-outline'],
  [/sal[áa]rio|pagamento|holerite|salary|paycheck|wage|sueldo|n[óo]mina/, 'cash-multiple'],
  [/freela|projeto|servi[çc]o|project|proyecto/, 'laptop'],
  [/b[ôo]nus|pr[êe]mio|13|bonus|aguinaldo|premio/, 'cash-plus'],
  [/reembols|estorno|devolu|refund/, 'cash-refund'],
  [/venda|loja|sales?\b|store|shop|tienda/, 'store-outline'],
  [/aluguel recebido|renda|rental income|alquiler cobrado/, 'home-city-outline'],
];

export function suggestIcon(name: string): string | null {
  const n = name.toLocaleLowerCase();
  return RULES.find(([re]) => re.test(n))?.[1] ?? null;
}

/** Primeira cor da paleta que ainda não foi usada (ou a próxima na ordem). */
export function suggestColor(used: string[]): string {
  const set = new Set(used.map((c) => c.toUpperCase()));
  return CATEGORY_COLORS.find((c) => !set.has(c.toUpperCase())) ?? CATEGORY_COLORS[used.length % CATEGORY_COLORS.length]!;
}
