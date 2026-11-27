import jsPDF from "jspdf";

const CORES = {
  fundo: "#140717",
  laranja: "#ff5400",
  texto: "#261429",
  textoSecundario: "#65546a",
  branco: "#fafafa",
  divisoria: "#d9ccd9",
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

function desenharFoto(pdf, foto, x, y) {
  const largura = 42;
  const altura = 52.5;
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
  pdf.circle(x + largura / 2, y + 17, 6, "F");
  pdf.roundedRect(x + 8, y + 28, 26, 15, 6, 6, "F");
}

export default async function baixarCarteirinha({
  nome, curso, matricula, cpf, nascimento, validade, email, logo, foto, codigoBarras
}) {
  const resposta = await fetch(logo);
  if (!resposta.ok) throw new Error("Logo indisponível");
  const imagem = new Uint8Array(await resposta.arrayBuffer());
  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  pdf.setProperties({ title: "Identidade estudantil" });

  const margem = 20;
  const larguraPagina = pdf.internal.pageSize.getWidth();
  const limiteDireito = larguraPagina - margem;
  const larguraUtil = limiteDireito - margem;
  pdf.setFillColor(CORES.fundo);
  pdf.rect(0, 0, larguraPagina, 70, "F");
  pdf.setFillColor(CORES.laranja);
  pdf.rect(0, 0, larguraPagina, 2.5, "F");
  pdf.addImage(imagem, "PNG", margem - 3.5, 14, 64, 64 * 158 / 500);
  escrever(pdf, "Identidade estudantil", margem, 46, 120, {
    tamanho: 26, cor: CORES.branco, negrito: true
  });

  const validadeX = limiteDireito - 39;
  pdf.setFillColor(CORES.laranja);
  pdf.roundedRect(validadeX, 34, 39, 25, 2, 2, "F");
  escrever(pdf, "Validade", validadeX + 4, 39, 31, { tamanho: 10 });
  escrever(pdf, validade, validadeX + 4, 46, 31, { tamanho: 15, negrito: true });

  desenharFoto(pdf, foto, margem, 87);
  const textoX = margem + 54;
  const larguraTexto = limiteDireito - textoX;
  let tamanhoNome = 21;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(tamanhoNome);
  while (tamanhoNome > 12 && pdf.splitTextToSize(nome, larguraTexto).length > 3) {
    pdf.setFontSize(--tamanhoNome);
  }
  const fimNome = escreverCampo(pdf, "Nome", nome, textoX, 90, larguraTexto, tamanhoNome);
  const fimCurso = escreverCampo(pdf, "Curso", curso, textoX, Math.max(116, fimNome + 5), larguraTexto, 17);

  const divisoriaY = Math.max(155, fimCurso + 12);
  pdf.setDrawColor(CORES.divisoria);
  pdf.setLineWidth(0.35);
  pdf.line(margem, divisoriaY, limiteDireito, divisoriaY);
  escrever(pdf, "Dados do estudante", margem, divisoriaY + 9, larguraUtil, { tamanho: 16, negrito: true });

  const dadosY = divisoriaY + 24;
  const larguraColuna = larguraUtil / 3;
  escreverCampo(pdf, "CPF", cpf, margem, dadosY, larguraColuna - 5);
  escreverCampo(pdf, "Nascimento", nascimento, margem + larguraColuna, dadosY, larguraColuna - 5);
  escreverCampo(pdf, "Matrícula", matricula, margem + 2 * larguraColuna, dadosY, larguraColuna);
  const fimEmail = escreverCampo(pdf, "E-mail", email, margem, dadosY + 23, larguraUtil);

  const codigoY = Math.max(239, fimEmail + 15);
  pdf.line(margem, codigoY - 6, limiteDireito, codigoY - 6);
  escrever(pdf, "Código de barras da matrícula", margem, codigoY, larguraUtil, { tamanho: 10, cor: CORES.textoSecundario });
  const escala = 92 / codigoBarras.largura;
  pdf.setFillColor("#000000");
  codigoBarras.barras.forEach(({ x, largura }) => {
    pdf.rect(margem + x * escala, codigoY + 8, largura * escala, 17, "F");
  });

  pdf.save("carteirinha-pilulas-de-mentoria.pdf");
}
