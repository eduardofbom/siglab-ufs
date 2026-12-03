import "dotenv/config";
import { app } from "./app";

const port = Number(process.env.PORT ?? 3001);

app.listen(port, () => {
  console.log(`[SIGLab-UFS API] Servidor rodando em http://localhost:${port}/api/health`);
});
