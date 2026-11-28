# Publicar o MyCash na Google Play

O app é compilado e enviado com o **EAS** (serviço do Expo): a compilação roda na nuvem,
a chave de assinatura fica guardada no Expo e não é preciso Android Studio.
Comandos rodam dentro da pasta `mobile/`.

## O que já está configurado no projeto

| Item | Onde | Valor |
|---|---|---|
| Nome do pacote Android | `mobile/app.json` → `expo.android.package` | `br.com.oasisserver.mycash` (**não pode mudar depois de publicar**) |
| Endereço do servidor dentro do app | `mobile/eas.json` → `build.*.env.EXPO_PUBLIC_API_URL` | `https://mycash.oasis-server.com.br` |
| Versão para a loja (`versionCode`) | `eas.json` → `appVersionSource: "remote"` + `autoIncrement` | o EAS guarda e soma 1 a cada build de produção |
| Versão visível (`1.0.0`) | `app.json` → `expo.version` | mude à mão a cada lançamento relevante |
| Ícones e splash | `mobile/assets/images/` | gerados por `mobile/store/make-icons.cjs` |
| Ícone da loja (512×512) | `mobile/store/play-store-icon-512.png` | enviar na página da loja |

Perfis do `eas.json`:

- **`preview`**: gera um `.apk` para instalar direto no seu celular e testar antes de enviar à loja.
- **`production`**: gera o `.aab` que a Google Play exige.

O `mobile/.env` **não** entra na compilação na nuvem (está no `.gitignore`); o endereço do
servidor vem do `eas.json`.

## 1. Contas (uma vez)

1. **Expo**: crie uma conta grátis em https://expo.dev.
2. **Google Play Console**: https://play.google.com/apps/publish/signup — taxa única de US$ 25
   e verificação de identidade.
3. No computador, dentro de `mobile/`:

   ```powershell
   npm install --global eas-cli
   eas login
   eas init
   ```

   O `eas init` cria o projeto no Expo e grava o `projectId` no `app.json` (faça commit dessa mudança).

## 2. Testar no celular (APK)

```powershell
eas build --platform android --profile preview
```

Na primeira vez, o EAS pergunta se deve **gerar a chave de assinatura (keystore)**: responda que sim.
Ela fica guardada no Expo; não a coloque no repositório. Ao terminar, o EAS mostra um link/QR
code para baixar e instalar o `.apk`.

## 3. Build para a loja (AAB)

```powershell
eas build --platform android --profile production
```

## 4. Criar o app no Play Console

1. **Criar app**: nome "MyCash", idioma português (Brasil), app (não jogo), gratuito.
2. **Conteúdo do app** (menu "Política"), preencher tudo:
   - **Política de privacidade**: URL pública (obrigatória — o app tem conta e dados financeiros).
   - **Exclusão de conta**: o app já tem "Excluir conta" em Ajustes; o Google também pede um
     **link na web** explicando como excluir (pode ser uma página no próprio site).
   - **Segurança dos dados**: o app coleta nome, e-mail e lançamentos financeiros; dados são
     enviados com criptografia (HTTPS); o usuário pode pedir a exclusão.
   - **Recursos financeiros**: declarar que é um app de controle de finanças pessoais, sem
     empréstimos, pagamentos ou investimentos.
   - Classificação de conteúdo, público-alvo (adultos), anúncios (não tem).
3. **Página da loja**: ícone 512×512 (`mobile/store/play-store-icon-512.png`), imagem de
   destaque 1024×500, pelo menos 2 capturas de tela do celular, descrição curta e completa.

## 5. Enviar o build

**Opção A, manual (mais simples na primeira vez):** baixe o `.aab` do painel do Expo e
arraste em Play Console → Testes → Teste interno → Criar versão.

**Opção B, automática com `eas submit`:**

1. Crie uma **conta de serviço do Google** com acesso ao Play Console e baixe a chave JSON
   (guia: https://expo.fyi/creating-google-service-account). **Não** coloque o JSON no repositório.
2. Cadastre a chave no Expo:

   ```powershell
   eas credentials --platform android
   ```

   (production → Google Service Account → configurar chave para envios à Play Store)
3. Envie:

   ```powershell
   eas submit --platform android --profile production
   ```

   O `eas.json` manda para a faixa **teste interno** como **rascunho** (exigência do Google
   enquanto o app nunca foi publicado). Depois, abra a versão no Play Console e conclua.

Dá para compilar e enviar de uma vez: `eas build --platform android --profile production --auto-submit`.

## 6. Do teste à produção

- Contas **pessoais** novas precisam fazer um **teste fechado** antes de liberar a produção
  (hoje: pelo menos 12 testadores inscritos durante 14 dias seguidos — confira a regra atual no
  Play Console). Contas de organização não têm essa exigência.
- Depois do teste, peça acesso à produção no Play Console e promova a versão.

## Atualizações

1. Se quiser, aumente `expo.version` no `app.json` (ex.: `1.0.1`).
2. `eas build --platform android --profile production` (o `versionCode` sobe sozinho).
3. Envie como no passo 5, agora na faixa desejada.

Mudanças só no servidor (API) não precisam de nova versão do app.

## Login com Google (pendente)

O botão "Entrar com Google" no Android precisa do **SHA-1 do certificado de assinatura do app**,
que aparece no Play Console (Configuração → Integridade do app → Assinatura de apps) e em
`eas credentials`. Com ele, cria-se o ID de cliente OAuth Android no Google Cloud.
