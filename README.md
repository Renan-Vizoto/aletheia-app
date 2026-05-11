# Aletheia — App Mobile

Aplicativo mobile do sistema **Aletheia**, desenvolvido como parte do TCC de Engenharia da Computação na Facens (2026). O app permite **registrar** e **verificar** a autenticidade de imagens usando hashes criptográficos e âncoras em blockchain, comunicando-se com a [aletheia-api](../aletheia-api/).

---

## Visão geral

O Aletheia oferece dois fluxos principais:

| Aba | O que faz |
|-----|-----------|
| **Registrar** | Captura uma foto pela câmera, envia para a API, que gera um hash SHA-256, ancora na blockchain e devolve o certificado com `tx_hash` e `block_number`. |
| **Verificar** | Escolhe uma imagem da galeria e consulta a API, que busca por hash exato ou, se não encontrar, tenta correspondência por hash perceptual (distância de Hamming). |

---

## Stack

- **React Native** com **Expo SDK 54**
- **TypeScript**
- **expo-camera** — captura de foto
- **expo-image-picker** — seleção da galeria
- **expo-media-library** — salvar cópia na galeria após registro
- **@react-native-async-storage/async-storage** — persistência local de configurações (URL da API e ID do registrante)
- **expo-haptics** — feedback tátil nas ações
- **expo-crypto** — geração de UUID para o ID do registrante anônimo
- Fontes: **Fraunces** e **Outfit** via `@expo-google-fonts`

---

## Pré-requisitos

- [Node.js](https://nodejs.org/) 18+
- [npm](https://www.npmjs.com/) (já vem com o Node)
- [Expo CLI](https://docs.expo.dev/get-started/installation/) — instalado globalmente ou via `npx`
- **Para rodar no celular físico:** [Expo Go](https://expo.dev/go) instalado no dispositivo (Android ou iOS)
- **Para emulador Android:** Android Studio com um AVD configurado
- **Para simulador iOS:** Xcode (somente macOS)
- A **aletheia-api** rodando e acessível na rede — veja [../aletheia-api/README.md](../aletheia-api/README.md)

---

## Instalação

```bash
# 1. Entre na pasta do projeto
cd aletheia-app

# 2. Instale as dependências
npm install
```

---

## Como rodar

### Expo Go (celular físico — recomendado para desenvolvimento)

```bash
npx expo start
```

Escaneie o QR code exibido no terminal com o app **Expo Go** (Android) ou com a câmera do iPhone (iOS).

### Emulador Android

```bash
npx expo start --android
```

> Requer Android Studio e um AVD em execução.

### Simulador iOS

```bash
npx expo start --ios
```

> Requer Xcode instalado (somente macOS).

### Navegador (web — funcionalidade limitada)

```bash
npx expo start --web
```

> Câmera e galeria podem não funcionar corretamente no navegador.

---

## Configuração da API

O app precisa se comunicar com a **aletheia-api**. O endereço é configurado dentro do próprio app tocando no ícone **⚙** no canto superior direito.

| Cenário | URL a usar |
|---------|------------|
| Emulador Android | `http://10.0.2.2:8080` (padrão automático) |
| Simulador iOS | `http://localhost:8080` (padrão automático) |
| **Celular físico** | `http://<IP-DO-PC-NA-WI-FI>:8080` — ex.: `http://192.168.0.12:8080` |

> **Dica:** o celular físico e o PC precisam estar na **mesma rede Wi-Fi**. Use o botão **"Testar conexão"** dentro do modal de configurações para validar antes de usar.

Também é possível definir a URL via variável de ambiente antes de iniciar:

```bash
EXPO_PUBLIC_API_URL=http://192.168.0.12:8080 npx expo start
```

---

## Estrutura do projeto

```
aletheia-app/
├── App.tsx                  # Componente raiz — câmera, abas e modal de configurações
├── index.ts                 # Entrypoint do Expo
├── app.json                 # Configuração do Expo (nome, permissões, ícones)
├── assets/                  # Ícones e splash screen
└── src/
    ├── api/
    │   ├── certify.ts       # Chamadas POST /certificates e GET /health
    │   └── verify.ts        # Chamada POST /certificates/verify
    ├── components/
    │   └── ViewfinderFrame.tsx  # Overlay visual da câmera
    ├── screens/
    │   └── VerifyScreen.tsx    # Tela da aba Verificar
    ├── lib/
    │   └── savePhotoToGallery.ts  # Salvar foto na galeria após registro
    ├── settings.ts          # Leitura/escrita de URL da API e ID do registrante
    └── theme.ts             # Paleta de cores e tokens de design
```

---

## Permissões solicitadas

| Permissão | Motivo |
|-----------|--------|
| Câmera | Captura de foto na aba Registrar |
| Fotos / Galeria (leitura) | Seleção de imagem na aba Verificar |
| Fotos / Galeria (escrita) | Salvar cópia da foto registrada no rolo |

As permissões são solicitadas em tempo de execução; nenhuma é exigida na abertura do app.

---

## Contexto acadêmico

Este app é o cliente mobile do **Sistema Aletheia**, protótipo desenvolvido no TCC:

> **"Sistema de certificação de autenticidade de conteúdo com auditoria em blockchain"**  
> Guilherme Matheus Fonseca Waizbart, Renan Vizoto Ferreira, Vinicius Cândido das Chagas  
> Orientação: Profa. Dra. Andréia Damasio de Leles  
> Engenharia da Computação — Centro Universitário Facens, 2026

