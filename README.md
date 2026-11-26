# DPOVision frontend

Interface para enviar um PDF e uma busca ao backend DPO Vision e visualizar sobre o documento as palavras selecionadas pela análise.

## Executar localmente

1. Inicie o projeto `dpo-vision-backend` em `http://127.0.0.1:8000`, conforme as instruções do backend.
2. Neste diretório, execute `npm install` e `npm run dev`.
3. Abra o endereço mostrado pelo Vite, selecione um ou mais PDFs e informe o que deseja encontrar. A busca é aplicada a todos os arquivos.

Durante o desenvolvimento, o Vite encaminha `/api` para o backend local. Para usar outro endereço, defina `VITE_API_URL` antes de iniciar ou compilar o frontend. Nesse caso, o backend precisa permitir a origem do frontend via CORS. Em produção, configure um proxy para `/api` ou defina essa variável na compilação.

O backend associa os trechos selecionados pelo Gemini às coordenadas do OCR. As marcações aparecem proporcionalmente em cada página e não alteram o PDF original. A qualidade da análise depende do OCR e do Gemini.

O botão no cabeçalho alterna entre os temas claro e escuro. A preferência fica salva no navegador; no primeiro acesso, é usado o tema do sistema.

Em **Conversas anteriores**, é possível reabrir ou excluir análises concluídas e iniciar uma nova análise. Os PDFs, as buscas e as marcações são salvos no armazenamento local do navegador deste dispositivo, sujeitos ao espaço disponível e à limpeza dos dados do navegador. Os arquivos salvos podem ser acessados por outras pessoas que usem o mesmo perfil do navegador.

Após a análise, as palavras encontradas já ficam selecionadas. Use a navegação acima do visualizador para alternar entre PDFs; cada arquivo mantém suas próprias marcações, cor e opacidade. Clique nas palavras reconhecidas para alterar a seleção e use os controles para ajustar cor e opacidade. **Baixar PDF marcado** cria uma cópia do PDF atual com essas marcações e mantém o texto original, que continua acessível. Para compartilhar cópias com o conteúdo selecionado ocultado, use **Excluir informações e baixar**, escolha os PDFs e selecione as páginas de cada um. Ao escolher vários PDFs, o download é um arquivo ZIP. Somente as palavras marcadas nas páginas escolhidas serão ocultadas; as demais páginas permanecem visíveis. O aplicativo cria novos PDFs a partir das páginas convertidas em imagens, com as áreas selecionadas cobertas em preto; o texto e as demais camadas dos arquivos originais não são copiados. A cor e a opacidade escolhidas para a visualização não alteram a cobertura preta das cópias.

Revise cuidadosamente todas as páginas antes de compartilhar: o OCR pode não reconhecer uma palavra ou delimitar toda a área que precisa ser ocultada. A cópia exportada não mantém texto pesquisável, links ou campos interativos.
