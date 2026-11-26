# DPOVision frontend

Interface para enviar um PDF e uma busca ao backend DPO Vision e visualizar sobre o documento as palavras selecionadas pela análise.

## Executar localmente

1. Inicie o projeto `dpo-vision-backend` em `http://127.0.0.1:8000`, conforme as instruções do backend.
2. Neste diretório, execute `npm install` e `npm run dev`.
3. Abra o endereço mostrado pelo Vite, selecione um PDF e informe o que deseja encontrar.

Durante o desenvolvimento, o Vite encaminha `/api` para o backend local. Para usar outro endereço, defina `VITE_API_URL` antes de iniciar ou compilar o frontend. Nesse caso, o backend precisa permitir a origem do frontend via CORS. Em produção, configure um proxy para `/api` ou defina essa variável na compilação.

O backend associa os trechos selecionados pelo Gemini às coordenadas do OCR. As marcações aparecem proporcionalmente em cada página e não alteram o PDF original. A qualidade da análise depende do OCR e do Gemini.

O botão no cabeçalho alterna entre os temas claro e escuro. A preferência fica salva no navegador; no primeiro acesso, é usado o tema do sistema.
