import jsPDF from "jspdf";

const CORES = {
  fundo: "#140717",
  laranja: "#ff5400",
  texto: "#261429",
  textoSecundario: "#65546a",
  papel: "#fbf8fb",
  painel: "#eee5ef",
  divisoria: "#dbcfde",
  avatar: "#492d48",
  silhueta: "#e6cfdf"
};

function escrever(pdf, valor, x, y, largura, { tamanho = 13, cor = CORES.texto, negrito = false } = {}) {
  pdf.setFont("helvetica", negrito ? "bold" : "normal");
  pdf.setFontSize(tamanho);
  pdf.setTextColor(cor);
  const texto = String(valor).replace(/\s+/g, " ").trim();
  const linhas = pdf.splitTextToSize(texto, largura);
  pdf.text(linhas, x, y, { baseline: "top", lineHeightFactor: 1.15 });
  return y + linhas.length * tamanho * 1.15 / pdf.internal.scaleFactor;
}

function escreverCampo(pdf, rotulo, valor, x, y, largura, tamanho = 13) {
  escrever(pdf, rotulo, x, y, largura, { tamanho: 10, cor: CORES.textoSecundario });
  return escrever(pdf, valor || "—", x, y + 6, largura, { tamanho, negrito: true });
}

function ajustarFonte(pdf, valor, largura, tamanho, maxLinhas) {
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(tamanho);
  while (tamanho > 9 && pdf.splitTextToSize(valor, largura).length > maxLinhas) {
    pdf.setFontSize(--tamanho);
  }
  return tamanho;
}

function desenharFoto(pdf, foto, x, y) {
  const largura = 50;
  const altura = 62.5;
  if (foto) {
    pdf.saveGraphicsState();
    pdf.roundedRect(x, y, largura, altura, 2, 2, null);
    pdf.clip();
    pdf.discardPath();
    pdf.addImage(foto, "JPEG", x, y, largura, altura);
    pdf.restoreGraphicsState();
    return;
  }

  pdf.setFillColor(CORES.avatar);
  pdf.roundedRect(x, y, largura, altura, 2, 2, "F");
  pdf.setFillColor(CORES.silhueta);
  pdf.circle(x + largura / 2, y + 22, 7.5, "F");
  pdf.roundedRect(x + 9, y + 34, 32, 19, 7, 7, "F");
}

export default async function baixarCarteirinha({
  nome, curso, matricula, cpf, nascimento, validade, email, nomeInstitucional,
  logo, logoAgrogestor, brasaoSP, foto, codigoBarras, comprovante
}) {
  const [imagem, agrogestor, brasao] = await Promise.all(
    [logo, logoAgrogestor, brasaoSP].map(async (url) => {
      const resposta = await fetch(url);
      if (!resposta.ok) throw new Error("Imagem indisponível");
      return new Uint8Array(await resposta.arrayBuffer());
    })
  );
  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  pdf.setProperties({ title: "Identidade estudantil" });

  const margem = 14;
  const larguraPagina = pdf.internal.pageSize.getWidth();
  const alturaPagina = pdf.internal.pageSize.getHeight();
  const meio = alturaPagina / 2;
  pdf.setFillColor(CORES.papel);
  pdf.rect(0, 0, larguraPagina, alturaPagina, "F");

  const faixaFoto = 49;
  pdf.setFillColor(CORES.laranja);
  pdf.rect(0, 0, faixaFoto, 84, "F");
  pdf.setFillColor(CORES.fundo);
  pdf.rect(faixaFoto, 0, larguraPagina - faixaFoto, 41, "F");
  pdf.setFillColor(CORES.painel);
  pdf.rect(faixaFoto, 41, larguraPagina - faixaFoto, 77, "F");
  pdf.addImage(imagem, "PNG", 64, 12, 60, 60 * 158 / 500);
  pdf.addImage(agrogestor, "PNG", 135, 10, 59, 59 * 127 / 360);
  escrever(pdf, nomeInstitucional, 68, 33, 134, { tamanho: 12, cor: CORES.papel, negrito: true });
  desenharFoto(pdf, foto, margem, 32);

  const textoX = 75;
  const larguraTexto = larguraPagina - textoX - margem;
  const tamanhoNome = ajustarFonte(pdf, nome, larguraTexto, 21, 3);
  const fimNome = escreverCampo(pdf, "Nome", nome, textoX, 49, larguraTexto, tamanhoNome);
  escreverCampo(pdf, "Curso", curso, textoX, Math.max(79, fimNome + 4), larguraTexto, 17);
  escreverCampo(pdf, "Matrícula", matricula, textoX, 104, 78);
  escrever(pdf, "Identidade estudantil", margem, 128, 146, { tamanho: 24, negrito: true });

  const validadeX = larguraPagina - 42;
  pdf.setFillColor(CORES.laranja);
  pdf.rect(validadeX, 101, 42, 40, "F");
  escrever(pdf, "Validade", validadeX + 6, 112, 30, { tamanho: 12, negrito: true });
  escrever(pdf, validade, validadeX + 6, 121, 30, { tamanho: 15, negrito: true });

  const topoVerso = meio + 2;
  const alturaDados = 105;
  const marcaX = larguraPagina - 48;
  const larguraDados = marcaX - margem - 8;
  pdf.setFillColor(CORES.divisoria);
  pdf.rect(0, meio - 2, larguraPagina, 4, "F");
  pdf.setFillColor(CORES.painel);
  pdf.rect(0, topoVerso, marcaX, alturaDados, "F");
  pdf.setFillColor(CORES.fundo);
  pdf.rect(marcaX, topoVerso, larguraPagina - marcaX, alturaDados, "F");
  pdf.setFillColor(CORES.laranja);
  pdf.rect(marcaX, topoVerso, 2.5, alturaDados, "F");
  pdf.addImage(brasao, "PNG", marcaX + 15, topoVerso + 13, 19, 22);
  escrever(pdf, "Referência visual", marcaX + 7, topoVerso + 39, 37, { tamanho: 8, cor: CORES.papel });
  escrever(pdf, "Estado de São Paulo", marcaX + 7, topoVerso + 44, 37, { tamanho: 8, cor: CORES.papel });
  if (comprovante) {
    const qrX = marcaX + 9;
    const qrY = topoVerso + 56;
    pdf.addImage(comprovante.qr, "PNG", qrX, qrY, 30, 30);
    escrever(pdf, "Ver comprovante", marcaX + 7, qrY + 34, 37, { tamanho: 9, cor: CORES.papel, negrito: true });
    pdf.link(qrX - 2, qrY, 34, 38, { url: comprovante.url });
  }

  escrever(pdf, "Dados do estudante", margem, topoVerso + 10, larguraDados, { tamanho: 19, negrito: true });
  const tamanhoNomeVerso = ajustarFonte(pdf, nome, larguraDados, 17, 3);
  const fimNomeVerso = escreverCampo(pdf, "Nome", nome, margem, topoVerso + 27, larguraDados, tamanhoNomeVerso);
  const dadosY = Math.max(topoVerso + 52, fimNomeVerso + 5);
  const larguraColuna = larguraDados / 3;
  escreverCampo(pdf, "CPF", cpf, margem, dadosY, larguraColuna - 4);
  escreverCampo(pdf, "Nascimento", nascimento, margem + larguraColuna, dadosY, larguraColuna - 4);
  escreverCampo(pdf, "Matrícula", matricula, margem + 2 * larguraColuna, dadosY, larguraColuna);
  const tamanhoEmail = ajustarFonte(pdf, email || "", larguraDados, 13, 3);
  escreverCampo(pdf, "E-mail", email, margem, dadosY + 22, larguraDados, tamanhoEmail);

  const codigoY = topoVerso + alturaDados + 7;
  escrever(pdf, "Código de barras da matrícula", margem, codigoY, larguraDados, { tamanho: 10, cor: CORES.textoSecundario });
  const escala = 115 / codigoBarras.largura;
  pdf.setFillColor("#000000");
  codigoBarras.barras.forEach(({ x, largura }) => {
    pdf.rect(margem + x * escala, codigoY + 8, largura * escala, 19, "F");
  });

  pdf.save("carteirinha-pilulas-de-mentoria.pdf");
}
