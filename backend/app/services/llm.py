import requests

from app.config import get_settings


class LLMError(RuntimeError):
    pass


class LLMClient:
    def __init__(self) -> None:
        self.settings = get_settings()

    def generate(self, system_prompt: str, user_prompt: str) -> str:
        if self.settings.use_ollama:
            return self._generate_ollama(system_prompt, user_prompt)
        return self._generate_openai(system_prompt, user_prompt)

    def _generate_openai(self, system_prompt: str, user_prompt: str) -> str:
        if not self.settings.openai_api_key:
            raise LLMError("OPENAI_API_KEY is not configured. Set USE_OLLAMA=true to use a local Ollama model.")

        url = self.settings.openai_base_url.rstrip("/") + "/chat/completions"
        payload = {
            "model": self.settings.openai_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if not self.settings.openai_model.startswith("gpt-5"):
            payload["temperature"] = 0.1

        response = requests.post(
            url,
            headers={
                "Authorization": f"Bearer {self.settings.openai_api_key}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=120,
        )
        if response.status_code >= 400:
            raise LLMError(f"OpenAI-compatible API error {response.status_code}: {response.text[:500]}")
        data = response.json()
        return data["choices"][0]["message"]["content"]

    def _generate_ollama(self, system_prompt: str, user_prompt: str) -> str:
        url = self.settings.ollama_base_url.rstrip("/") + "/api/chat"
        response = requests.post(
            url,
            json={
                "model": self.settings.ollama_model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "stream": False,
                "options": {"temperature": 0.1},
            },
            timeout=180,
        )
        if response.status_code >= 400:
            raise LLMError(f"Ollama API error {response.status_code}: {response.text[:500]}")
        data = response.json()
        return data.get("message", {}).get("content", "")
