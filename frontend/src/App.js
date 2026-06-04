import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { jsPDF } from "jspdf";

function App() {

  const [symptoms, setSymptoms] = useState("");
  const [chat, setChat] = useState([]);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [latestReport, setLatestReport] = useState(null);
  const [listening, setListening] = useState(false);
  const chatContainerRef = useRef(null);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  
  useEffect(() => {

    const scrollToBottom = () => {

      if (chatContainerRef.current) {

        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: "smooth"
        });
      }
    };

    // Small delay ensures DOM fully renders
    requestAnimationFrame(scrollToBottom);

  }, [chat, loading]);

  useEffect(() => {

    if (textareaRef.current) {

      textareaRef.current.style.height = "auto";

      textareaRef.current.style.height =
        textareaRef.current.scrollHeight + "px";
    }

  }, [symptoms]);

  const medicalCorrections = {

    "breast": "chest",
    "my love": "my left arm",
    "particle": "pain",
    "business": "weakness",
    "inners": "nausea",
    "comfort": "discomfort",
    "fatty": "fatigue",
    "beginners": "dizziness",
    "wedding": "spreading",
    "breast dizziness": "chest dizziness",
    "just pane": "chest pain",
    "chess pain": "chest pain",
    "my left": "my left arm",
    "my right": "my right arm",
    "my chest": "my chest",
    "my head": "my head",
    "my stomach": "my stomach",
    "my back": "my back",
    "left arm pain": "left arm pain",
    "left arm": "left arm",
    "right arm": "right arm"

  };

  const stopListening = () => {

    if (recognitionRef.current) {

      recognitionRef.current.onend = null;

      recognitionRef.current.stop();

      recognitionRef.current = null;
    }

    setListening(false);
  };

  const startListening = () => {
    if (listening) {

      stopListening();

      return;
    }

    // Browser speech recognition
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    // Check browser support
    if (!SpeechRecognition) {

      alert("Speech Recognition not supported");

      return;
    }
    

    // Create recognition instance
    if (recognitionRef.current) {
      stopListening();
    }

    const recognition = new SpeechRecognition();

    recognitionRef.current = recognition;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;

    recognition.lang = "en-US";

    recognition.start();

    setListening(true);

    // When speech recognized
    recognition.onresult = (event) => {

      let transcript = "";

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {

        if (event.results[i].isFinal) {

          transcript +=
            event.results[i][0].transcript + " ";
        }
      }

      const cleanedTranscript =
        cleanMedicalText(transcript);

      if (cleanedTranscript.trim()) {
        setSymptoms((prev) =>
          (prev + " " + cleanedTranscript).trim()
        );
      }
    };

    // When speech ends
    recognition.onend = () => {

      setListening(false);

      recognitionRef.current = null;
    };
  };

  const cleanMedicalText = (text) => {

    let cleaned = text;

    Object.keys(medicalCorrections).forEach((wrongWord) => {

      const regex = new RegExp(`\\b${wrongWord}\\b`, "gi");

      cleaned = cleaned.replace(
        regex,
        medicalCorrections[wrongWord]
      );
    });

    return cleaned;
  };

  const detectEmergency = (text) => {

    const lowerText = text.toLowerCase();

    // Heart attack symptoms
    if (lowerText.includes("chest pain") &&
      (
        lowerText.includes("left arm") ||
        lowerText.includes("arm pain") ||
        lowerText.includes("shortness of breath") ||
        lowerText.includes("sweating")
      )
    ) {

      return {
        title: "Possible Heart Emergency",
        message:
          "Chest pain with breathing difficulty or arm pain may indicate a heart attack. Seek immediate medical attention."
      };
    }

    // Stroke symptoms
    if (
      lowerText.includes("slurred speech") ||
      lowerText.includes("face drooping") ||
      lowerText.includes("one side weakness")
    ) {

      return {
        title: "Possible Stroke Warning",
        message:
          "Possible stroke symptoms detected. Immediate medical attention is recommended."
      };
    }

    // Breathing emergency
    if (
      lowerText.includes("difficulty breathing") ||
      lowerText.includes("cannot breathe")
    ) {

      return {
        title: "Breathing Emergency",
        message:
          "Severe breathing symptoms detected. Please seek urgent medical help."
      };
    }

    return null;
  };

  const downloadReport = () => {

    if (!latestReport) {

      alert("Generate a prediction first");

      return;
    }

    const doc = new jsPDF();

      let y = 20;

      doc.setFontSize(18);

      doc.text("AI Health Assistant Report", 20, y);

      y += 20;

      doc.setFontSize(12);

    const symptomLines =
      doc.splitTextToSize(
        latestReport.symptoms,
        170
      );

      doc.text("Symptoms:", 20, y);

      y += 10;

      doc.text(
        symptomLines,
        20,
        y
      );

      y += symptomLines.length * 7;

      y += 20;

      doc.text("Predictions:", 20, y);

      y += 10;

      latestReport.predictions.forEach((item, index) => {

        if (y > 260) {

          doc.addPage();

          y = 20;
        }

        doc.setFontSize(14);

        doc.text(
          `${index + 1}. ${item.disease}`,
          20,
          y
        );

        y += 10;

        doc.setFontSize(11);

        doc.text(
          `Confidence: ${item.confidence}%`,
          25,
          y
        );

        y += 8;

        doc.text(
          `Specialist: ${item.doctor}`,
          25,
          y
        );

        y += 10;

        if (item.precautions) {

          doc.text(
            "Precautions:",
            25,
            y
          );

          y += 8;

          item.precautions.forEach((tip) => {

            doc.text(
              `• ${tip}`,
              30,
              y
            );

            y += 8;
          });
        }

        y += 8;
      });

      if (latestReport.emergency) {

        y += 10;

        doc.text(
          `Emergency: ${latestReport.emergency.title}`,
          20,
          y
        );
      }

      doc.save("AI_Health_Report.pdf");
    };

  const fetchHistory = async () => {

    try {

        const response = await axios.get(
          "http://127.0.0.1:5000/history"
        );

        setHistory(response.data);

        setShowHistory(true);

      } catch (error) {

        console.log(error);
      }
  };
  

  const handlePredict = async () => {

    if (recognitionRef.current) {
      stopListening();
    }

    if (!symptoms.trim()) {
      return;
    }
    
    setLoading(true);

    try {

      const response = await axios.post(
        "http://127.0.0.1:5000/predict",
        {
          message: symptoms
        }
      );

      const botMessage = {
        type: "bot",
        predictions: response.data.predictions
      };

      setLatestReport({
        symptoms,
        predictions: response.data.predictions,
        emergency: detectEmergency(symptoms)
      });

      const userMessage = {
        type: "user",
        text: symptoms
      };

      const emergencyAlert =
        detectEmergency(symptoms);

      setChat((prev) => {

        const updatedChat = [
          ...prev,
          userMessage
        ];

        if (emergencyAlert) {

          updatedChat.push({
            type: "emergency",
            title: emergencyAlert.title,
            message: emergencyAlert.message
          });
        }

        updatedChat.push(botMessage);

        return updatedChat;
      });

      setSymptoms("");
      setLoading(false);

    } catch (error) {

        console.log(error);
        setLoading(false);

        setChat((prev) => [
          ...prev,
          {
            type: "bot",
            text: "Sorry, I encountered an error while processing your request."
          }
        ]);
      }
  };

  return (

    <div className="min-h-screen bg-gray-100 flex items-center justify-center py-6">

      <div className="bg-white shadow-2xl rounded-2xl p-10 max-w-6xl w-full mx-4 min-h-[90vh] flex flex-col">

        <h1 className="text-4xl font-bold text-center mb-6">
          AI Health Assistant
        </h1>

        <p className="text-sm text-red-500 text-center mb-4">
          ⚠️ This AI assistant provides educational information only and is not a substitute for professional medical advice.
        </p>

        <p className="text-gray-600 mb-4 text-center">
          Enter your symptoms
        </p>

        <textarea
          ref={textareaRef}
          placeholder="Describe your symptoms..."

          value={symptoms}

          onChange={(e) => setSymptoms(e.target.value)}

          onKeyDown={(e) => {

            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !loading
            ) {

              e.preventDefault();

              handlePredict();
            }
          }}

          className="w-full border p-3 rounded-xl mb-5 resize-none leading-7 min-h-[70px] max-h-[300px] overflow-y-auto"
        />
      
        <div className="flex gap-3">

        <button
          onClick={downloadReport}
          className="flex-1 bg-green-600 text-white py-3 rounded-xl hover:bg-green-700"
        >
          📄 Download Report
        </button>

        <button
          onClick={() => {

            if (showHistory) {

              setShowHistory(false);

            } else {

              fetchHistory();
            }
          }}
          className="flex-1 bg-purple-600 text-white py-3 rounded-xl hover:bg-purple-700"
        >
          📋 History
        </button>

        <button
          onClick={handlePredict}
          disabled={loading}
          className={`flex-1 py-3 rounded-xl text-white
          ${loading
            ? "bg-blue-400"
            : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {loading ? "Predicting..." : "Predict Disease"}
        </button>

        <button
          onClick={startListening}
          disabled={loading}
          className={`w-20 rounded-xl text-white
          ${loading
            ? "bg-gray-400 cursor-not-allowed"
            : listening
              ? "bg-red-500"
              : "bg-green-600 hover:bg-green-700"
          }`}
        >
          🎤
        </button>
        </div>

        <div
          ref={chatContainerRef}
          className="mt-6 h-[450px] overflow-y-auto pr-4 flex flex-col gap-4"
          >

          {chat.map((message, index) => (

            <div key={index} className="px-2">

              {message.type === "emergency" && (

                <div className="flex justify-center mb-4">

                  <div className="bg-red-100 border border-red-500 text-red-700 px-5 py-4 rounded-2xl shadow max-w-[90%]">

                    <h2 className="font-bold text-lg mb-2">
                      🚨 {message.title}
                    </h2>

                    <p>
                      {message.message}
                    </p>

                  </div>

                </div>
              )}

              {message.type === "user" && (

                <div className="flex justify-end mb-4 w-full">

                  <div className="bg-blue-600 text-white px-4 py-3 rounded-2xl max-w-[65%] shadow">
                    {message.text}
                  </div>

                </div>
              )}

              {message.type === "bot" && (

                <div className="flex justify-start mb-4 w-full">

                  <div className="bg-gray-100 p-4 rounded-2xl shadow max-w-[75%]">

                    {/* Error message */}
                    {message.text && (

                      <p className="text-red-500">
                        {message.text}
                      </p>
                    )}

                    {/* Predictions */}
                    {message.predictions && (

                      <>

                        <h2 className="font-bold mb-3">
                          Top Predictions
                        </h2>

                        {message.predictions.map((item, idx) => (

                          <div
                            key={idx}
                            className="mb-3 bg-white p-4 rounded-xl shadow-sm"
                          >

                            <p className="text-blue-700 font-semibold">
                              {item.disease}
                            </p>

                            <div className="mt-3">

                              <div className="flex justify-between mb-1">

                                <span className="text-sm font-medium">
                                  Confidence
                                </span>

                                <span className="text-sm font-bold">
                                  {item.confidence}%
                                </span>

                              </div>

                              <div className="w-full bg-gray-200 rounded-full h-3">

                                <div
                                  className={`h-3 rounded-full transition-all duration-700 ${
                                    item.confidence > 70
                                      ? "bg-green-500"
                                      : item.confidence > 40
                                      ? "bg-yellow-500"
                                      : "bg-red-500"
                                  }`}
                                  style={{
                                    width: `${item.confidence}%`
                                  }}
                                ></div>

                              </div>

                            </div>

                            <p className="text-green-700 mt-2 font-medium">
                              Recommended Specialist: {item.doctor}
                            </p>

                            <div className="mt-3">

                              <p className="font-semibold text-gray-700">
                                Precautions:
                              </p>

                              <ul className="list-disc list-inside text-gray-600 mt-1">

                                {item.precautions.map((tip, tipIndex) => (

                                  <li key={tipIndex}>
                                    {tip}
                                  </li>

                                ))}

                              </ul>

                            </div>

                          </div>

                        ))}

                      </>

                    )}

                  </div>

                </div>
              )}
              

            </div>
          ))}
            
            {loading && (

              <div className="flex justify-start px-2">

                <div className="bg-gray-100 px-5 py-4 rounded-2xl shadow flex gap-2 items-center">

                  <div className="w-3 h-3 bg-gray-500 rounded-full animate-bounce"></div>

                  <div
                    className="w-3 h-3 bg-gray-500 rounded-full animate-bounce"
                    style={{ animationDelay: "0.2s" }}
                  ></div>

                  <div
                    className="w-3 h-3 bg-gray-500 rounded-full animate-bounce"
                    style={{ animationDelay: "0.4s" }}
                  ></div>

                </div>

              </div>
            )}

        </div>
                {showHistory && (

                      <div className="mt-6 border-t pt-4">

                        <h2 className="text-2xl font-bold mb-4">
                          📋 Prediction History
                        </h2>

                        <div className="max-h-[300px] overflow-y-auto">

                          {history.map((item) => (

                            <div
                              key={item.id}
                              className="bg-gray-100 p-4 rounded-xl mb-3 border-l-4 border-purple-600"
                            >

                              <p>
                                <strong>Disease:</strong> {item.disease}
                              </p>

                              <p>
                                <strong>Confidence:</strong> {item.confidence}%
                              </p>

                              <p>
                                <strong>Doctor:</strong> {item.doctor}
                              </p>

                              <p className="mt-2">
                                <strong>Symptoms:</strong>
                              </p>

                              <p className="text-gray-600 text-sm">
                                {item.symptoms}
                              </p>

                              <p className="mt-2">
                                <strong>Date:</strong>{" "}
                                {new Date(item.created_at).toLocaleString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit"
                                })}
                              </p>

                            </div>

                          ))}

                        </div>

                      </div>
                    )}

      </div>

    </div>
  );
}

export default App;