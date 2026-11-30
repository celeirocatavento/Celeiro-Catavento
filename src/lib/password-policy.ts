const COMMON = new Set([
  "123456789012",
  "123456789123",
  "password1234",
  "senha1234567",
  "qwertyuiopas",
  "admin1234567",
  "celeirocatavento",
  "catavento123",
]);

export function passwordProblem(password: string, usuario: string) {
  if (password.length < 12 || password.length > 200) return "A senha precisa ter pelo menos 12 caracteres.";
  const folded = password.normalize("NFKC").toLowerCase();
  const name = normalizePiece(usuario);
  if (folded.includes("celeiro") || (name && folded.includes(name)) || COMMON.has(folded)) {
    return "Escolha uma senha que não seja óbvia.";
  }
  return "";
}

function normalizePiece(value: string) {
  return value.normalize("NFKC").trim().toLowerCase();
}
