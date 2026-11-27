import JsBarcode from "jsbarcode";

export default function codigoBarrasCarteirinha(matricula) {
  const resultado = {};
  JsBarcode(resultado, matricula, { format: "CODE128", displayValue: false });
  const modulos = resultado.encodings.map(({ data }) => data).join("");
  const margem = 10;
  return {
    largura: modulos.length + 2 * margem,
    barras: Array.from(modulos.matchAll(/1+/g), (barra) => ({
      x: barra.index + margem,
      largura: barra[0].length
    }))
  };
}
