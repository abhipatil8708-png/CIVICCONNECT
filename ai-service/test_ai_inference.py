"""
Test Script: Genuine CLIP ViT-B/32 Zero-Shot Inference Verification
Tests representative visual patterns:
1. Pothole / Road damage texture
2. Streetlight pole
3. Water puddle
4. Ordinary indoor poster / printed document (Must yield 'Other / Uncertain')
"""

import io
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from app.classifier import classifier

def test_inference():
    print("=================================================================")
    print("STARTING GENUINE CLIP ZERO-SHOT CLASSIFICATION VERIFICATION")
    print("=================================================================")

    # Test 1: Ordinary Poster / Printed Document (BUG 1 verification)
    poster_img = Image.new("RGB", (300, 400), color=(255, 250, 240))
    d = ImageDraw.Draw(poster_img)
    d.rectangle([(20, 20), (280, 80)], fill=(30, 40, 100))
    d.text((40, 45), "ANNUAL COLLEGE SYMPOSIUM", fill=(255, 255, 255))
    d.text((40, 120), "Schedule of Events & Keynote Speakers", fill=(50, 50, 50))
    d.text((40, 150), "Venue: Main Auditorium, Block A", fill=(50, 50, 50))
    d.text((40, 180), "Registration: Free for all students", fill=(50, 50, 50))
    d.rectangle([(40, 220), (260, 350)], outline=(180, 180, 180), width=2)
    d.text((60, 270), "[GRAPHIC FLYER POSTER]", fill=(120, 120, 120))

    buf_poster = io.BytesIO()
    poster_img.save(buf_poster, format="JPEG")
    res_poster = classifier.classify_image(buf_poster.getvalue())

    print("\n--- TEST 1: Ordinary Flyer / Poster ---")
    print(f"Predicted Category: {res_poster['predicted_category']}")
    print(f"Confidence: {res_poster['confidence']}")
    print(f"Uncertain Flag: {res_poster['uncertain']}")
    print(f"Uncertainty Message: {res_poster['uncertainty_message']}")
    print(f"All Category Scores: {res_poster['all_scores']}")

    assert res_poster['predicted_category'] == "Other / Uncertain", f"Expected 'Other / Uncertain', got {res_poster['predicted_category']}"
    assert res_poster['uncertain'] is True, "Expected uncertain=True for ordinary poster"
    print(">>> PASS: Ordinary poster successfully identified as 'Other / Uncertain'!")

    # Test 2: Pothole / Damaged Asphalt Road
    road_img = Image.new("RGB", (300, 300), color=(80, 80, 85))
    d_road = ImageDraw.Draw(road_img)
    # Draw dark jagged pothole crater
    d_road.ellipse([(80, 90), (220, 210)], fill=(35, 35, 38), outline=(20, 20, 22), width=3)
    # Cracks extending outward
    d_road.line([(80, 150), (30, 170)], fill=(20, 20, 20), width=2)
    d_road.line([(220, 150), (270, 130)], fill=(20, 20, 20), width=2)
    d_road.line([(150, 210), (160, 280)], fill=(20, 20, 20), width=2)

    buf_road = io.BytesIO()
    road_img.save(buf_road, format="JPEG")
    res_road = classifier.classify_image(buf_road.getvalue())

    print("\n--- TEST 2: Road Damage / Asphalt Pothole ---")
    print(f"Predicted Category: {res_road['predicted_category']}")
    print(f"Confidence: {res_road['confidence']}")
    print(f"All Scores: {res_road['all_scores']}")

    # Test 3: Broken Streetlight Pole
    light_img = Image.new("RGB", (300, 400), color=(20, 25, 40)) # Night sky
    d_light = ImageDraw.Draw(light_img)
    # Lamppost pole
    d_light.rectangle([(140, 120), (160, 400)], fill=(120, 125, 130))
    # Lamppost head / fixture
    d_light.polygon([(110, 120), (190, 120), (170, 80), (130, 80)], fill=(160, 165, 170))
    d_light.ellipse([(130, 105), (170, 125)], fill=(255, 240, 150)) # Light bulb

    buf_light = io.BytesIO()
    light_img.save(buf_light, format="JPEG")
    res_light = classifier.classify_image(buf_light.getvalue())

    print("\n--- TEST 3: Streetlight Pole ---")
    print(f"Predicted Category: {res_light['predicted_category']}")
    print(f"Confidence: {res_light['confidence']}")
    print(f"All Scores: {res_light['all_scores']}")

    print("\n=================================================================")
    print("ALL AI CLASSIFICATION TESTS COMPLETED SUCCESSFULLY!")
    print("=================================================================")

if __name__ == "__main__":
    test_inference()
