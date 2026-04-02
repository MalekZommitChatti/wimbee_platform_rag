# Wimbee Platform - Système RAG Professionnel 🐝

Bienvenue sur le projet **Wimbee Platform**, une application de réseau social d'entreprise augmentée par une Intelligence Artificielle de type RAG (Retrieval-Augmented Generation). 

Ce système permet aux employés de poser des questions sur les documents internes de l'entreprise (RH, Opérations, Finance) avec une isolation stricte des données selon le rôle de l'utilisateur.

---

## 🏗️ Architecture

Le projet est divisé en deux parties principales :
1.  **Frontend (`WimSocialBee`)** : Développé en Next.js 15+, il gère l'interface utilisateur, l'authentification (NextAuth + Supabase) et la logique métier.
2.  **Backend (`rag-backend`)** : Une micro-API Flask en Python qui gère l'indexation des documents (ChromaDB), la recherche sémantique et la génération de réponses via LLM (OpenAI/Gemini via OpenRouter).

---

## 🚀 Comment démarrer le projet

### 1. Prérequis
- **Node.js** (v18+)
- **Python** (v3.10+)
- Un compte **Supabase** (pour la base de données et le stockage)
- Une clé API **OpenRouter** (ou OpenAI/Gemini)

### 2. Configuration du Backend (Python)
Rendez-vous dans le dossier `rag-backend` :
```bash
cd rag-backend
# (Optionnel) Créer un environnement virtuel
python -m venv venv
./venv/Scripts/activate  # Windows

# Installer les dépendances
pip install -r requirements.txt

# Créer votre fichier .env (voir .env.example)
# Lancer le serveur
python api.py
```
Le backend tournera sur `http://localhost:5001`.

### 3. Configuration du Frontend (Next.js)
Rendez-vous dans le dossier `WimSocialBee` :
```bash
cd WimSocialBee

# Installer les dépendances
npm install

# Créer votre fichier .env (voir les variables requises ci-dessous)
# Lancer l'application
npm run dev
```
L'application sera disponible sur `http://localhost:3000`.

---

## 🔑 Variables d'Environnement (.env)

### Pour le Backend (`rag-backend/.env`)
- `OPENAI_API_KEY` : Votre clé API.
- `OPENAI_BASE_URL` : (Facultatif) Pour utiliser OpenRouter par exemple.
- `SUPABASE_URL` & `SUPABASE_KEY` : Pour la synchronisation des fichiers.

### Pour le Frontend (`WimSocialBee/.env`)
- `DATABASE_URL` : URL de connexion Supabase (Prisma).
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- `NEXTAUTH_SECRET` : Clé pour la session.

---

## 🏗️ Premier Démarrage & Synchronisation (Important)

Lorsque vous clonez le projet, la base de données de recherche locale (**ChromaDB**) est vide. Pour que l'Assistant puisse répondre, vous devez effectuer une première synchronisation :

1.  Assurez-vous que vos Buckets Supabase contiennent des documents PDF.
2.  Dans le dossier `rag-backend`, lancez :
    ```bash
    python sync_storage.py
    ```
3.  Le script va télécharger les fichiers et créer les index de recherche. Vous ne devez faire cela qu'une seule fois au début, ou dès que vous ajoutez de nouveaux documents sur Supabase.

---

## ✨ Fonctionnalités Avancées
- **Citations Sources** : L'IA cite le nom des fichiers PDF utilisés pour ses réponses.
- **Mémoire Contextuelle** : L'Assistant suit le fil de la discussion (Anaphores, contexte).
- **Isolation par Rôle** : Un utilisateur RH ne peut pas voir les documents financiers.
- **Mode Nouveau Chat** : Réinitialisation instantanée de la session de chat.

---

## 🛠️ Maintenance & Indexation
Pour synchroniser de nouveaux documents depuis Supabase vers la base de données vectorielle locale :
```bash
# Envoyer un POST sur /api/sync du backend
curl -X POST http://localhost:5001/api/sync
```
