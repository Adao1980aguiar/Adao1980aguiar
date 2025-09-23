# 🧪 GUIA DE TESTES - APP PONTUAL

## 🎯 MÉTODOS DE TESTE DISPONÍVEIS

### 📱 MÉTODO 1: EXPO GO (RECOMENDADO)
1. **Baixe Expo Go** no seu celular
2. **Execute o comando**:
   ```bash
   cd frontend
   npx expo start --tunnel
   ```
3. **Escaneie o QR Code** que aparecerá
4. **App abrirá no seu celular**

### 🌐 MÉTODO 2: BROWSER (DISPONÍVEL AGORA)
- **URL**: http://localhost:3000
- **Funciona para**: Layout, navegação, design
- **Limitações**: Notificações podem não funcionar

### 📦 MÉTODO 3: APK DE TESTE
```bash
# Gerar APK para instalação
eas build --platform android --profile preview
```

---

## 🧪 CENÁRIOS DE TESTE

### ✅ TELA DE LOGIN
**O que testar:**
- [ ] Interface carrega corretamente
- [ ] Imagem de pontualidade aparece
- [ ] Botão Google funciona
- [ ] Design responsivo

**Como testar:**
1. Abra o app
2. Verifique se todos elementos estão visíveis
3. Clique no botão "Entrar com Google"

### ✅ TELA DE ALARMES  
**O que testar:**
- [ ] Lista de alarmes (vazia inicialmente)
- [ ] Botão "+" para criar alarme
- [ ] Imagem de relógio/agenda aparece
- [ ] Header com nome do usuário

**Como testar:**
1. Faça login (ou simule)
2. Verifique tela principal
3. Teste navegação para criar alarme

### ✅ CRIAR ALARME
**O que testar:**
- [ ] Seleção de horário funciona
- [ ] Campos de input respondem
- [ ] Toggle de recorrência
- [ ] Seleção de dias da semana
- [ ] Opções de sons
- [ ] Botão salvar

**Como testar:**
1. Clique em "+"
2. Preencha horário (ex: 07:30)
3. Digite nome do alarme
4. Ative recorrência
5. Selecione dias
6. Escolha som
7. Salve

### ✅ NOTIFICAÇÕES
**O que testar:**
- [ ] Permissões solicitadas
- [ ] Alarme agenda corretamente
- [ ] Notificação dispara no horário

**Como testar:**
1. Crie alarme para 1 minuto no futuro
2. Aguarde notificação
3. Verifique se aparece mesmo com app fechado

---

## 🔧 RESOLVENDO PROBLEMAS

### 🚫 Emulador não funciona
**Soluções:**
1. Use Expo Go no celular físico
2. Teste no navegador web
3. Gere APK para instalação

### 🚫 QR Code não aparece
```bash
# Force tunnel
npx expo start --tunnel --clear

# Ou use localhost
npx expo start --localhost
```

### 🚫 App não carrega no celular
1. Verifique conexão WiFi
2. Celular e PC na mesma rede
3. Tente reiniciar Expo Go

### 🚫 Login Google não funciona
- Configure Web Client ID real
- Teste com usuário real do Google
- Verifique Firebase Console

---

## 📊 CHECKLIST DE TESTE

### Funcionalidades Core:
- [ ] App inicia sem erros
- [ ] Telas carregam corretamente
- [ ] Navegação funciona
- [ ] Campos de input respondem
- [ ] Dados são salvos
- [ ] Notificações funcionam

### Design/UX:
- [ ] Layout responsivo
- [ ] Imagens aparecem
- [ ] Cores e tipografia corretas
- [ ] Botões têm feedback visual
- [ ] Loading states funcionam

### Performance:
- [ ] App carrega rápido (<3s)
- [ ] Transições suaves
- [ ] Sem travamentos
- [ ] Baixo uso de bateria

---

## 🎯 RESULTADO ESPERADO

Após os testes, você deve ter:
- ✅ App funcional no celular
- ✅ Todos recursos testados
- ✅ Bugs identificados (se houver)
- ✅ Confiança para publicar

**O APP PONTUAL ESTÁ PRONTO PARA TESTES! 🚀**