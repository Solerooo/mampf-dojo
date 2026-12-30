# Essens-Erkennung: Modell und Wortliste

`scan/modell.onnx` ist der Bildteil von TinyCLIP-ViT-40M-32-Text-19M (LAION-400M), nach ONNX exportiert und dynamisch auf 8 Bit verkleinert
(Eingang `bild` [1,3,224,224] mit CLIP-Mittelwert und -Streuung, Ausgang `vektor` mit 512 Werten, normiert).

`scan/woerter.bin`: je Zeile aus `tools/scan/essen.txt` ein Textvektor (512 × int8). Berechnet mit dem Textteil desselben Modells:
Jede englische Bezeichnung in fünf Vorlagen („a photo of {}.“, „a photo of {}, a type of food.“, „a close-up photo of {} on a table.“,
„a smartphone photo of {}.“, „{} seen from above.“), Mittelwert, normiert, je Vektor auf ±127 gerundet.

Zeilen in `essen.txt`: `Name|englisch; getrennt|kcal je 100 g|Eiweiß je 100 g|Einheit|Gramm je Einheit|übliche Anzahl|Suchwörter`.
Steht bei Englisch nur „-“, ist der Vektor null: Das Lebensmittel gibt es dann nur in Suche und Text, nicht im Scanner.
Wer ein Lebensmittel ergänzt, muss den Vektor neu berechnen und an derselben Stelle einfügen. Ohne Modell geht es auch als eigenes Lebensmittel in der App.

Getestet mit 22 künstlich erzeugten Essensfotos (vier davon in `tests/fotos/`): in 20 lag das richtige Gericht vorn, in allen unter den ersten sechs.
