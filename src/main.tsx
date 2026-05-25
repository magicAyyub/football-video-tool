import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/global.css";

// StrictMode désactivé : il provoque un double-mount des composants en dev,
// ce qui complique le debug du <video> et lance deux requêtes HTTP pour
// rien sur le même fichier vidéo. À réactiver plus tard pour vérifier
// l'absence de side-effects mal cleanés.
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<App />);
