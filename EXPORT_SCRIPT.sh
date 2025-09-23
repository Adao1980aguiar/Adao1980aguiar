#!/bin/bash

# Script para criar arquivo de exportação do App Pontual
echo "🚀 Criando pacote de exportação do App Pontual..."

# Criar diretório de exportação
mkdir -p /tmp/pontual-export

# Copiar frontend (sem node_modules)
echo "📱 Copiando arquivos do frontend..."
cp -r /app/frontend /tmp/pontual-export/
rm -rf /tmp/pontual-export/frontend/node_modules
rm -rf /tmp/pontual-export/frontend/.expo
rm -rf /tmp/pontual-export/frontend/dist

# Copiar backend
echo "⚙️ Copiando arquivos do backend..."
cp -r /app/backend /tmp/pontual-export/

# Copiar documentação
echo "📄 Copiando documentação..."
cp /app/BUILD_INSTRUCTIONS.md /tmp/pontual-export/
cp /app/RELEASE_CHECKLIST.md /tmp/pontual-export/
cp /app/README.md /tmp/pontual-export/

# Criar README específico
cat > /tmp/pontual-export/README_EXPORT.md << 'EOF'
# 📱 APP PONTUAL - EXPORTAÇÃO COMPLETA

## 🎯 CONTEÚDO EXPORTADO
- ✅ Frontend completo (Expo React Native)
- ✅ Backend completo (FastAPI + MongoDB)
- ✅ Configurações Firebase
- ✅ Documentação de build
- ✅ Todas as funcionalidades implementadas

## 🚀 COMO GERAR AAB

### 1. Instalar dependências
```bash
cd frontend
npm install
```

### 2. Instalar ferramentas Expo
```bash
npm install -g @expo/cli eas-cli
```

### 3. Login
```bash
expo login
eas login
```

### 4. Gerar AAB
```bash
eas build --platform android --profile production
```

## 📱 RESULTADO
- Arquivo AAB para Google Play Console
- Tempo estimado: 10-15 minutos

**APP PRONTO PARA PUBLICAÇÃO! 🎉**
EOF

# Criar arquivo ZIP
echo "📦 Criando arquivo ZIP..."
cd /tmp && tar -czf pontual-app-complete.tar.gz pontual-export/

echo "✅ Exportação completa!"
echo "📦 Arquivo criado: /tmp/pontual-app-complete.tar.gz"
echo "📂 Tamanho: $(du -h /tmp/pontual-app-complete.tar.gz | cut -f1)"

# Listar conteúdo
echo "📋 Conteúdo exportado:"
tar -tzf /tmp/pontual-app-complete.tar.gz | head -20
echo "... e mais arquivos"