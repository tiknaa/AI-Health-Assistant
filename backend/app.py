from datetime import datetime
import spacy
from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
import joblib
from flask_sqlalchemy import SQLAlchemy

# Create Flask app
app = Flask(__name__)

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///health_assistant.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

class Prediction(db.Model):

    id = db.Column(db.Integer, primary_key=True)

    symptoms = db.Column(db.Text)

    disease = db.Column(db.String(100))

    confidence = db.Column(db.Float)

    doctor = db.Column(db.String(100))

    created_at = db.Column(
        db.DateTime,
        default=datetime.now
    )

# Enable CORS
CORS(app)

# Load NLP model
nlp = spacy.load("en_core_web_sm")

# Load trained model
model = joblib.load("disease_model.pkl")

# Load label encoder
encoder = joblib.load("label_encoder.pkl")

# Load dataset to get symptom names
df = pd.read_csv("Training.csv")

# Remove unwanted columns
df = df.loc[:, ~df.columns.str.contains('^Unnamed')]

# Get symptom columns
symptom_list = list(df.columns[:-1])

# Symptom mapping
symptom_mapping = {
    "stomach pain": "abdominal_pain",
    "belly pain": "abdominal_pain",
    "head pain": "headache",
    "throwing up": "vomiting",
    "feeling tired": "fatigue",
    "skin rashes": "skin_rash",
    "high temperature": "fever",
    "runny nose": "continuous_sneezing"
}

# Disease to doctor mapping
doctor_mapping = {

    "Fungal infection": "Dermatologist",
    "Allergy": "Allergist",
    "GERD": "Gastroenterologist",
    "Chronic cholestasis": "Hepatologist",
    "Drug Reaction": "General Physician",
    "Peptic ulcer disease": "Gastroenterologist",
    "Gastroenteritis": "Gastroenterologist",
    "Diabetes": "Endocrinologist",
    "Hypertension": "Cardiologist",
    "Migraine": "Neurologist",
    "Heart attack": "Cardiologist",
    "Pneumonia": "Pulmonologist",
    "Tuberculosis": "Pulmonologist",
    "Common Cold": "General Physician",
    "Chicken pox": "Dermatologist",
    "Malaria": "Infectious Disease Specialist",
    "Dengue": "General Physician",
    "Typhoid": "General Physician",
    "Hepatitis B": "Hepatologist",
    "Acne": "Dermatologist",
    "Arthritis": "Orthopedic Specialist",

}

# Disease information
disease_info = {

    "Fungal infection": {
        "precautions": [
            "Maintain proper hygiene",
            "Keep skin dry",
            "Avoid sharing towels"
        ]
    },

    "Migraine": {
        "precautions": [
            "Avoid stress",
            "Take proper sleep",
            "Stay hydrated"
        ]
    },

    "Diabetes": {
        "precautions": [
            "Monitor blood sugar",
            "Exercise regularly",
            "Avoid excess sugar"
        ]
    },

    "Hypertension": {
        "precautions": [
            "Reduce salt intake",
            "Exercise daily",
            "Avoid stress"
        ]
    },

    "Peptic ulcer disease": {
        "precautions": [
            "Avoid spicy food",
            "Eat on time",
            "Reduce caffeine intake"
        ]
    },

    "Common Cold": {
        "precautions": [
            "Drink warm fluids",
            "Take rest",
            "Avoid cold exposure"
        ]
    }
}

# NLP symptom extraction
def extract_symptoms(user_input):

    user_input = user_input.lower()

    detected_symptoms = []

    # Check mapped symptoms
    for phrase, symptom in symptom_mapping.items():

        if phrase in user_input:
            detected_symptoms.append(symptom)

    # Check direct symptoms
    for symptom in symptom_list:

        formatted = symptom.replace("_", " ")

        if formatted in user_input:
            detected_symptoms.append(symptom)

    return list(set(detected_symptoms))

# Home route
@app.route("/")
def home():
    return "AI Health Assistant Backend Running"

# Prediction route
@app.route("/predict", methods=["POST"])
def predict():

    # Get request data
    data = request.get_json()

    # User sentence
    user_input = data["message"]

    # Extract symptoms using NLP
    symptoms = extract_symptoms(user_input)

    # Empty symptom vector
    input_data = [0] * len(symptom_list)

    # Convert symptoms into ML vector
    for symptom in symptoms:

        if symptom in symptom_list:

            index = symptom_list.index(symptom)

            input_data[index] = 1

    # Predict probabilities
    probabilities = model.predict_proba([input_data])[0]

    # Top 3 predictions
    top_indices = probabilities.argsort()[-3:][::-1]

    results = []

    for index in top_indices:

        disease = encoder.inverse_transform([index])[0]

        confidence = round(probabilities[index] * 100, 2)

        doctor = doctor_mapping.get(
        disease, "General Physician"
        )

        info = disease_info.get(
            disease,
            {
                "precautions": [
                    "Consult a doctor for proper guidance"
                ]
            }
        )

        results.append({
            "disease": disease,
            "confidence": confidence,
            "doctor": doctor,
            "precautions": info["precautions"]
        })

    record = Prediction(

            symptoms=user_input,

            disease=results[0]["disease"],

            confidence=results[0]["confidence"],

            doctor=results[0]["doctor"]
        )

    db.session.add(record)

    db.session.commit()

    return jsonify({
        "detected_symptoms": symptoms,
        "predictions": results
    })

@app.route("/history", methods=["GET"])
def history():

    records = Prediction.query.order_by(
        Prediction.created_at.desc()
    ).all()

    result = []

    for row in records:

        result.append({
            "id": row.id,
            "symptoms": row.symptoms,
            "disease": row.disease,
            "confidence": row.confidence,
            "doctor": row.doctor,
            "created_at": row.created_at.strftime("%d-%m-%Y %H:%M")
        })

    return jsonify(result)

# Run server
if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    app.run(debug=True)

