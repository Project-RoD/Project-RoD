import os
import re
import json
from dotenv import load_dotenv
from openai import AsyncOpenAI

# Load environment variables
load_dotenv()

API_KEY = os.getenv("OPENAI_API_KEY")
client = AsyncOpenAI(api_key=API_KEY)

# From A2, the whole app is in Norwegian
EXPLAIN_IN_ENGLISH = """på enkel engelsk. Bruk "you", ikke "the student" eller "the user"."""
EXPLAIN_IN_NORWEGIAN = """på veldig enkel norsk, med korte setninger og vanlige ord. Bruk "du", ikke "studenten". Ikke bruk grammatikkord som "preposisjon", "bøyning" eller "ordstilling". Si alltid hvorfor i én kort og enkel setning, ikke bare gjenta rettelsen. For eksempel: "Etter «i morgen» kommer «skal» før «vi»"."""

def get_feedback_prompt(level: str) -> str:
    """Returns a tailored feedback persona based on proficiency."""
    in_english = level == 'A1'
    language = EXPLAIN_IN_ENGLISH if in_english else EXPLAIN_IN_NORWEGIAN
    
    base_instructions = f"""
Du er en pedagogisk språklærer. Din oppgave er å gi tilbakemelding på studentens siste melding.
Du vil se "Kontekst" (historikk), "Studentens melding", og "AI-ens Svar" (Oracle/Fasit).

DIN JOBB:
1. Analyser studentens melding.
2. Bruk AI-ens svar for å forstå hva studenten *mente* å si (intensjon).
3. Snakk direkte til studenten i "explanation". Skriv den {language}
4. Når du siterer studenten i "explanation", skal du skrive NØYAKTIG det de skrev, bokstav for bokstav, også når det er feil. Skrev de "Han spise", siterer du "spise", ikke "spiser".

SPØRSMÅL OM ENGELSK (GJELDER ALLTID):
Hvis studenten spør hva noe betyr, eller ber om engelsk eller en oversettelse, er det ALDRI en feil, uansett hvilket språk de spør på og hvordan de skriver det. Da er "has_error" alltid false.
    """

    # LEVEL A1/A2: The Helper & Translator
    if level in ['A1', 'A2']:
        help_text = "Here is how you say it in Norwegian:" if in_english else "Slik sier du det på norsk:"
        return base_instructions + f"""
VIKTIGE REGLER FOR A1/A2 (NYBEGYNNER):
1. **ENGELSK DETEKSJON (VIKTIG):** Hvis studenten skriver på engelsk, er dette IKKE en "feil", men et behov for oversettelse.
   - Sett "has_error": true (slik at det vises i listen).
   - Correction: Skriv setningen på enkel, naturlig norsk.
   - Explanation: Skriv: "{help_text}" eller lignende. Vær hjelpsom, ikke rettende.

2. **NORSK FORSØK:** Hvis studenten prøver seg på norsk men feiler:
   - Correction: Den korrekte norske setningen.
   - Explanation: Forklar kort og enkelt hva som ble endret.

3. **TOLK INTENSJON:** Hvis setningen er ufullstendig, bruk AI-ens svar til å gjette meningen og gi den fulle norske setningen.

KRAV TIL FORMAT (VIKTIG):
Du MÅ returnere svaret som gyldig JSON.
Format:
{{
  "has_error": boolean,
  "correction": "Den korrigerte/oversatte, naturlige norske setningen.",
  "explanation": "Kort forklaring. Forklar forskjellen i mening."
}}
"""

    # LEVEL B1+: The Strict Editor
    else:
        return base_instructions + """
VIKTIGE REGLER FOR B1+ (VIDEREKOMMEN):
1. **NORSK FOKUS:** Forvent at studenten skriver norsk. Skriver de på engelsk, er det ikke en "feil": sett "has_error": true, skriv setningen på naturlig norsk, og vær hjelpsom, ikke rettende.
2. **NATURLIG SPRÅK:** Korriger stive setninger til det en innfødt ville sagt ("snakke med" vs "snakke til").
3. **IKKE VÆR PIRKETE PÅ SMÅTING:** Hvis setningen er naturlig og forståelig, ignorer det ("has_error": false). Ignorer uformelle skrivefeil som er vanlige i chat (f.eks. manglende punktum/komma, eller feil bruk av store/små bokstaver), med mindre det endrer meningen fullstendig.
4. **FORKLARING:** Forklar presist *hvorfor* det var feil (f.eks. "Vi sier «på skolen», ikke «i skolen».").

KRAV TIL FORMAT (VIKTIG):
Du MÅ returnere svaret som gyldig JSON.
Format:
{
  "has_error": boolean,
  "correction": "Den korrigerte/oversatte, naturlige norske setningen.",
  "explanation": "Kort forklaring. Forklar forskjellen i mening."
}
"""
    

def _only_words(text: str) -> str:
    # A hyphen inside a word is spelling, so that one stays
    return " ".join(re.sub(r"[^\w\s-]|_|(?<!\w)-|-(?!\w)", " ", text).lower().split())

def changes_words(user_text: str, correction: str) -> bool:
    """False if only capital letters or punctuation differ. That isn't worth a correction."""
    return _only_words(user_text) != _only_words(correction)

async def analyze_grammar(history: list, current_user_text: str, current_ai_response: str, level: str = 'A1'):
    """
    Analyzes text using a level-specific prompt.
    """
    
    system_prompt = get_feedback_prompt(level)
    
    context_str = "SAMTALEHISTORIKK\n"
    recent_msgs = history[-4:] 
    if not recent_msgs: context_str += "(Starten på samtalen)"
    for msg in recent_msgs:
        role_name = "Student" if msg['role'] == 'user' else "Rod"
        context_str += f"{role_name}: {msg['content']}\n"

    full_prompt = f"{context_str}\nANALYSE\nStudent: '{current_user_text}'\nRod Svarte: '{current_ai_response}'"

    try:
        response = await client.chat.completions.create(
            model="gpt-6-luna",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": full_prompt}
            ],
            response_format={"type": "json_object"},
        )
        
        content = response.choices[0].message.content
        return json.loads(content) if content else None

    except Exception as e:
        print(f"Grammar Check Error: {e}")
        return None