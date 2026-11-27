import jsPDF from "jspdf";

const CORES = {
  fundo: "#261429",
  rodape: "#140717",
  marca: "#1a0f1f",
  borda: "#634552",
  laranja: "#ff5400",
  destaque: "#ff9c6c",
  texto: "#fafafa",
  secundario: "#e6cfdf",
  avatar: "#492d48"
};

const X = 24.5;
const LARGURA = 161;
const ALTURA = LARGURA * 54 / 85.6;
const ALTURA_RODAPE = 14;

function escrever(pdf, valor, x, y, largura, {
  tamanho = 11, cor = CORES.texto, negrito = false, maxLinhas = 1, align = "left"
} = {}) {
  pdf.setFont("helvetica", negrito ? "bold" : "normal");
  pdf.setFontSize(tamanho);
  pdf.setTextColor(cor);
  const texto = String(valor).replace(/\s+/g, " ").trim();
  const linhas = pdf.splitTextToSize(texto, largura);
  if (linhas.length > maxLinhas) {
    linhas.length = maxLinhas;
    let ultima = linhas[maxLinhas - 1];
    while (pdf.getTextWidth(`${ultima}…`) > largura) {
      ultima = ultima.slice(0, -1);
    }
    linhas[maxLinhas - 1] = `${ultima.trimEnd()}…`;
  }
  pdf.text(linhas, x, y, { align, baseline: "top" });
  return linhas.length * tamanho * 1.15 / pdf.internal.scaleFactor;
}

function desenharCampos(pdf, campos, x, y, largura) {
  campos.forEach(([rotulo, valor]) => {
    escrever(pdf, rotulo, x, y, largura, { tamanho: 9, cor: CORES.secundario });
    y += 4.5;
    y += escrever(pdf, valor, x, y, largura, { tamanho: 11.5, negrito: true, maxLinhas: 2 });
    y += 2.5;
  });
}

function desenharFace(pdf, y, desenharConteudo) {
  pdf.saveGraphicsState();
  pdf.roundedRect(X, y, LARGURA, ALTURA, 4, 4, null);
  pdf.clip();
  pdf.discardPath();
  pdf.setFillColor(CORES.fundo);
  pdf.rect(X, y, LARGURA, ALTURA, "F");
  desenharConteudo();
  pdf.restoreGraphicsState();
  pdf.setDrawColor(CORES.borda);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(X, y, LARGURA, ALTURA, 4, 4, "S");
}

export default async function baixarCarteirinha({ frente, verso, validade, email, logo, foto, codigoBarras }) {
  const resposta = await fetch(logo);
  if (!resposta.ok) throw new Error("Logo indisponível");
  const imagem = new Uint8Array(await resposta.arrayBuffer());
  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  pdf.setProperties({ title: "Carteirinha do aluno" });

  const frenteY = (297 - ALTURA * 2 - 9) / 2;
  desenharFace(pdf, frenteY, () => {
    const rodapeY = frenteY + ALTURA - ALTURA_RODAPE;
    pdf.setFillColor(CORES.laranja);
    pdf.rect(X, frenteY, 40, rodapeY - frenteY - 6, "F");
    const fotoX = X + 7;
    const fotoY = frenteY + 21;
    if (foto) {
      pdf.saveGraphicsState();
      pdf.roundedRect(fotoX, fotoY, 38, 47.5, 2, 2, null);
      pdf.clip();
      pdf.discardPath();
      pdf.addImage(foto, "JPEG", fotoX, fotoY, 38, 47.5);
      pdf.restoreGraphicsState();
    } else {
      pdf.setFillColor(CORES.avatar);
      pdf.roundedRect(fotoX, fotoY, 38, 47.5, 2, 2, "F");
      pdf.setFillColor(CORES.secundario);
      pdf.circle(X + 26, frenteY + 38, 5.7, "F");
      pdf.roundedRect(X + 14, frenteY + 47, 24, 15, 6, 6, "F");
    }
    pdf.setDrawColor(CORES.texto);
    pdf.setLineWidth(0.7);
    pdf.roundedRect(fotoX, fotoY, 38, 47.5, 2, 2, "S");
    pdf.addImage(imagem, "PNG", X + 51, frenteY + 8, 47, 47 * 158 / 500);
    desenharCampos(pdf, frente, X + 54, frenteY + 28, 101);

    pdf.setFillColor(CORES.rodape);
    pdf.rect(X, rodapeY, LARGURA, ALTURA_RODAPE, "F");
    escrever(pdf, "Identidade estudantil", X + 7, rodapeY + 4.3, 105, {
      tamanho: 13, cor: CORES.destaque, negrito: true
    });
    if (validade) {
      const x = X + LARGURA - 7;
      escrever(pdf, "Validade", x, rodapeY + 2.4, 35, { tamanho: 8, align: "right" });
      escrever(pdf, validade, x, rodapeY + 6.2, 35, { tamanho: 10, negrito: true, align: "right" });
    }
  });

  const versoY = frenteY + ALTURA + 9;
  desenharFace(pdf, versoY, () => {
    const alturaRodape = 22;
    const rodapeY = versoY + ALTURA - alturaRodape;
    const marcaX = X + LARGURA - 44;
    pdf.setFillColor(CORES.marca);
    pdf.rect(marcaX, versoY, 44, rodapeY - versoY, "F");
    pdf.setFillColor(CORES.laranja);
    pdf.rect(marcaX, versoY, 1, rodapeY - versoY, "F");
    pdf.addImage(imagem, "PNG", marcaX + 3, versoY + 37, 38, 38 * 158 / 500);
    escrever(pdf, "Dados do estudante", X + 7, versoY + 8, 100, {
      tamanho: 14, cor: CORES.destaque, negrito: true
    });
    desenharCampos(pdf, verso, X + 7, versoY + 20, 103);
    pdf.setFillColor(CORES.rodape);
    pdf.rect(X, rodapeY, LARGURA, alturaRodape, "F");
    const larguraCodigo = 86;
    const codigoX = X + (LARGURA - larguraCodigo) / 2;
    const codigoY = rodapeY + 2;
    const escala = larguraCodigo / codigoBarras.largura;
    pdf.setFillColor("#ffffff");
    pdf.rect(codigoX, codigoY, larguraCodigo, 12, "F");
    pdf.setFillColor("#000000");
    codigoBarras.barras.forEach(({ x, largura }) => {
      pdf.rect(codigoX + x * escala, codigoY + 1, largura * escala, 10, "F");
    });
    if (email) {
      escrever(pdf, email, X + LARGURA / 2, rodapeY + 15, LARGURA - 14, {
        tamanho: 9, maxLinhas: 2, align: "center"
      });
    }
  });

  pdf.save("carteirinha-pilulas-de-mentoria.pdf");
}
