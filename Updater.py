import customtkinter as ctk
import tkinter as tk
from tkinter import messagebox
import requests
import platform
import hashlib
import threading
from datetime import datetime
import random
import sys
import os

# Настройка внешнего вида customtkinter
ctk.set_appearance_mode("dark")
ctk.set_default_color_theme("dark-blue")

# Конфигурация Supabase
SUPABASE_URL = "https://your-project.supabase.co"
SUPABASE_KEY = "your-supabase-anon-key"
TABLE_NAME = "users"

class StarfieldCanvas(ctk.CTkCanvas):
    """Canvas с анимацией звездного неба"""
    def __init__(self, master, **kwargs):
        super().__init__(master, **kwargs)
        self.width = 800
        self.height = 600
        self.stars = []
        self.create_stars(100)
        self.animate()
    
    def create_stars(self, count):
        """Создание звезд"""
        for _ in range(count):
            x = random.randint(0, self.width)
            y = random.randint(0, self.height)
            size = random.uniform(0.5, 2.5)
            speed = random.uniform(0.1, 0.8)
            brightness = random.randint(100, 220)
            
            star = self.create_oval(
                x, y, x + size, y + size,
                fill=f"#{brightness:02x}{brightness:02x}{brightness:02x}",
                outline=""
            )
            
            self.stars.append({
                "id": star,
                "x": x,
                "y": y,
                "size": size,
                "speed": speed,
                "brightness": brightness,
                "twinkle_speed": random.uniform(0.01, 0.03),
                "twinkle_dir": 1
            })
    
    def animate(self):
        """Анимация звезд"""
        for star in self.stars:
            # Движение звезд
            star["x"] += star["speed"]
            if star["x"] > self.width:
                star["x"] = 0
                star["y"] = random.randint(0, self.height)
            
            # Мерцание
            star["brightness"] += star["twinkle_speed"] * star["twinkle_dir"]
            if star["brightness"] > 220 or star["brightness"] < 100:
                star["twinkle_dir"] *= -1
            
            # Обновление позиции и цвета
            self.coords(
                star["id"],
                star["x"], star["y"],
                star["x"] + star["size"], star["y"] + star["size"]
            )
            
            brightness_int = int(star["brightness"])
            color = f"#{brightness_int:02x}{brightness_int:02x}{brightness_int:02x}"
            self.itemconfig(star["id"], fill=color)
        
        self.after(30, self.animate)

class ModernActivationApp:
    def __init__(self):
        # Инициализация главного окна
        self.root = ctk.CTk()
        self.root.title("J.A.R.V.I.S. Activation")
        
        # Настройка темы
        ctk.set_appearance_mode("dark")
        
        # Полноэкранный режим
        screen_width = self.root.winfo_screenwidth()
        screen_height = self.root.winfo_screenheight()
        
        # Окно на половину экрана
        self.width = screen_width // 2
        self.height = screen_height
        
        self.root.geometry(f"{self.width}x{self.height}+{self.width//2}+0")
        
        # Словари для текстов
        self.texts = {
            "english": {
                "title": "JARVIS BY VOICETECH",
                "subtitle": "AI Assistant System",
                "enter_code": "Enter activation code",
                "submit": "ACTIVATE SYSTEM",
                "welcome": "Welcome back, {}",
                "loading": "Verifying credentials...",
                "error_incorrect": "Invalid activation key",
                "error_hwid": "Device authorization failed",
                "error_internet": "No internet connection",
                "error_unknown": "System error occurred",
                "select_lang": "LANGUAGE",
                "status_ready": "Ready for activation",
                "copyright": "© 2024 VoiceTech Systems. All rights reserved."
            },
            "russian": {
                "title": "JARVIS BY VOICETECH",
                "subtitle": "Система ИИ-помощника",
                "enter_code": "Введите код активации",
                "submit": "АКТИВИРОВАТЬ СИСТЕМУ",
                "welcome": "С возвращением, {}",
                "loading": "Проверка учетных данных...",
                "error_incorrect": "Неверный ключ активации",
                "error_hwid": "Ошибка авторизации устройства",
                "error_internet": "Нет подключения к интернету",
                "error_unknown": "Произошла системная ошибка",
                "select_lang": "ЯЗЫК",
                "status_ready": "Готово к активации",
                "copyright": "© 2024 VoiceTech Systems. Все права защищены."
            }
        }
        
        self.current_lang = "english"
        
        # Создание интерфейса
        self.create_ui()
        
        # Запуск
        self.root.mainloop()
    
    def create_ui(self):
        """Создание пользовательского интерфейса"""
        # Фрейм для звездного фона
        self.bg_frame = ctk.CTkFrame(self.root, fg_color="#000000")
        self.bg_frame.pack(fill="both", expand=True)
        
        # Canvas с звездами
        self.star_canvas = StarfieldCanvas(
            self.bg_frame,
            bg="#000000",
            highlightthickness=0
        )
        self.star_canvas.pack(fill="both", expand=True)
        
        # Основной контейнер
        self.main_container = ctk.CTkFrame(
            self.star_canvas,
            fg_color="transparent",
            bg_color="transparent"
        )
        self.main_container.place(relx=0.5, rely=0.5, anchor="center")
        
        # Заголовок
        self.title_label = ctk.CTkLabel(
            self.main_container,
            text=self.texts[self.current_lang]["title"],
            font=("Montserrat", 36, "bold"),
            text_color="#ffffff"
        )
        self.title_label.pack(pady=(0, 5))
        
        # Подзаголовок
        self.subtitle_label = ctk.CTkLabel(
            self.main_container,
            text=self.texts[self.current_lang]["subtitle"],
            font=("Montserrat", 14),
            text_color="#a0a0a0"
        )
        self.subtitle_label.pack(pady=(0, 40))
        
        # Фрейм для выбора языка
        self.lang_frame = ctk.CTkFrame(
            self.main_container,
            fg_color="#1a1a1a",
            corner_radius=10
        )
        self.lang_frame.pack(pady=(0, 30))
        
        self.lang_label = ctk.CTkLabel(
            self.lang_frame,
            text=self.texts[self.current_lang]["select_lang"],
            font=("Montserrat", 11, "bold"),
            text_color="#808080"
        )
        self.lang_label.pack(side="left", padx=(15, 10), pady=10)
        
        # Кнопки переключения языка
        self.lang_btn_frame = ctk.CTkFrame(
            self.lang_frame,
            fg_color="transparent"
        )
        self.lang_btn_frame.pack(side="left", padx=(0, 15), pady=10)
        
        self.eng_btn = ctk.CTkButton(
            self.lang_btn_frame,
            text="EN",
            width=50,
            height=30,
            font=("Montserrat", 10, "bold"),
            fg_color="#2a2a2a" if self.current_lang == "english" else "#1a1a1a",
            hover_color="#3a3a3a",
            command=lambda: self.set_language("english")
        )
        self.eng_btn.pack(side="left", padx=(0, 5))
        
        self.rus_btn = ctk.CTkButton(
            self.lang_btn_frame,
            text="RU",
            width=50,
            height=30,
            font=("Montserrat", 10, "bold"),
            fg_color="#2a2a2a" if self.current_lang == "russian" else "#1a1a1a",
            hover_color="#3a3a3a",
            command=lambda: self.set_language("russian")
        )
        self.rus_btn.pack(side="left")
        
        # Поле ввода кода
        self.code_entry = ctk.CTkEntry(
            self.main_container,
            width=350,
            height=50,
            placeholder_text=self.texts[self.current_lang]["enter_code"],
            placeholder_text_color="#666666",
            font=("Montserrat", 14),
            text_color="#ffffff",
            fg_color="#0a0a0a",
            border_color="#333333",
            corner_radius=8
        )
        self.code_entry.pack(pady=(0, 20))
        
        # Кнопка активации
        self.activate_btn = ctk.CTkButton(
            self.main_container,
            text=self.texts[self.current_lang]["submit"],
            width=350,
            height=50,
            font=("Montserrat", 14, "bold"),
            fg_color="#0066cc",
            hover_color="#0055aa",
            corner_radius=8,
            command=self.activate
        )
        self.activate_btn.pack(pady=(0, 20))
        
        # Статус
        self.status_label = ctk.CTkLabel(
            self.main_container,
            text=self.texts[self.current_lang]["status_ready"],
            font=("Montserrat", 12),
            text_color="#666666"
        )
        self.status_label.pack()
        
        # Копирайт
        self.copyright_label = ctk.CTkLabel(
            self.star_canvas,
            text=self.texts[self.current_lang]["copyright"],
            font=("Montserrat", 10),
            text_color="#404040"
        )
        self.copyright_label.place(relx=0.5, rely=0.95, anchor="center")
        
        # Градиентная линия (декоративная)
        self.create_gradient_line()
    
    def create_gradient_line(self):
        """Создание градиентной линии под заголовком"""
        line_canvas = tk.Canvas(
            self.main_container,
            height=2,
            width=400,
            bg="#000000",
            highlightthickness=0
        )
        line_canvas.pack(pady=(10, 30))
        
        # Градиент от прозрачного к синему и обратно
        for i in range(200):
            alpha = abs(i - 100) / 100  # 0 в центре, 1 по краям
            color = self.interpolate_color("#000000", "#0066cc", alpha)
            line_canvas.create_line(i*2, 0, i*2, 2, fill=color)
    
    def interpolate_color(self, color1, color2, alpha):
        """Интерполяция цвета"""
        r1, g1, b1 = int(color1[1:3], 16), int(color1[3:5], 16), int(color1[5:7], 16)
        r2, g2, b2 = int(color2[1:3], 16), int(color2[3:5], 16), int(color2[5:7], 16)
        
        r = int(r1 + (r2 - r1) * alpha)
        g = int(g1 + (g2 - g1) * alpha)
        b = int(b1 + (b2 - b1) * alpha)
        
        return f"#{r:02x}{g:02x}{b:02x}"
    
    def set_language(self, lang):
        """Установка языка"""
        self.current_lang = lang
        
        # Обновление текстов
        texts = self.texts[lang]
        
        self.title_label.configure(text=texts["title"])
        self.subtitle_label.configure(text=texts["subtitle"])
        self.lang_label.configure(text=texts["select_lang"])
        self.code_entry.configure(placeholder_text=texts["enter_code"])
        self.activate_btn.configure(text=texts["submit"])
        self.status_label.configure(text=texts["status_ready"])
        self.copyright_label.configure(text=texts["copyright"])
        
        # Обновление кнопок языка
        self.eng_btn.configure(fg_color="#2a2a2a" if lang == "english" else "#1a1a1a")
        self.rus_btn.configure(fg_color="#2a2a2a" if lang == "russian" else "#1a1a1a")
    
    def get_hwid(self):
        """Получение HWID устройства"""
        try:
            system_info = f"{platform.node()}{platform.processor()}{platform.system()}"
            return hashlib.sha256(system_info.encode()).hexdigest()[:32]
        except:
            return "unknown_device"
    
    def activate(self):
        """Активация системы"""
        code = self.code_entry.get().strip()
        
        if not code or code == self.texts[self.current_lang]["enter_code"]:
            return
        
        # Показ загрузки
        self.activate_btn.configure(
            state="disabled",
            text=self.texts[self.current_lang]["loading"],
            fg_color="#333333"
        )
        self.status_label.configure(text="", text_color="#666666")
        
        # Запуск проверки в отдельном потоке
        thread = threading.Thread(target=self.check_activation, args=(code,))
        thread.daemon = True
        thread.start()
    
    def check_activation(self, code):
        """Проверка активационного кода"""
        try:
            # Проверка интернета
            try:
                requests.get("https://google.com", timeout=5)
            except:
                self.show_error("error_internet")
                return
            
            # Получение HWID
            hwid = self.get_hwid()
            
            # Запрос к Supabase
            headers = {
                "apikey": SUPABASE_KEY,
                "Authorization": f"Bearer {SUPABASE_KEY}",
                "Content-Type": "application/json"
            }
            
            # Поиск ключа
            response = requests.get(
                f"{SUPABASE_URL}/rest/v1/{TABLE_NAME}",
                headers=headers,
                params={"subscription_key": f"eq.{code}"},
                timeout=10
            )
            
            if response.status_code != 200:
                self.show_error("error_unknown")
                return
            
            data = response.json()
            
            if not data:
                self.show_error("error_incorrect")
                return
            
            user_data = data[0]
            device_count = user_data.get("device_count", 0)
            stored_hwid = user_data.get("hwid")
            
            if device_count == 0:
                # Первая активация
                update_data = {
                    "device_count": 1,
                    "hwid": hwid,
                    "last_activation": datetime.now().isoformat()
                }
                
                update_response = requests.patch(
                    f"{SUPABASE_URL}/rest/v1/{TABLE_NAME}",
                    headers=headers,
                    params={"subscription_key": f"eq.{code}"},
                    json=update_data,
                    timeout=10
                )
                
                if update_response.status_code == 204:
                    self.show_welcome(user_data.get("first_name", "User"))
                else:
                    self.show_error("error_unknown")
                    
            elif stored_hwid == hwid:
                # Устройство авторизовано
                self.show_welcome(user_data.get("first_name", "User"))
            else:
                # HWID не совпадает
                self.show_error("error_hwid")
                
        except requests.exceptions.Timeout:
            self.show_error("error_internet")
        except requests.exceptions.RequestException:
            self.show_error("error_internet")
        except Exception as e:
            print(f"Error: {e}")
            self.show_error("error_unknown")
        finally:
            self.reset_button()
    
    def show_error(self, error_type):
        """Показ ошибки"""
        error_text = self.texts[self.current_lang][error_type]
        self.root.after(0, lambda: self.status_label.configure(
            text=error_text,
            text_color="#ff4444"
        ))
    
    def show_welcome(self, first_name):
        """Показ приветствия"""
        welcome_text = self.texts[self.current_lang]["welcome"].format(first_name)
        
        # Анимация успеха
        self.root.after(0, lambda: self.status_label.configure(
            text=welcome_text,
            text_color="#44ff44"
        ))
        
        self.root.after(0, lambda: self.activate_btn.configure(
            fg_color="#00aa00",
            text="✓ ACTIVATED"
        ))
        
        # Закрытие через 3 секунды
        self.root.after(3000, self.root.destroy)
    
    def reset_button(self):
        """Сброс кнопки активации"""
        self.root.after(0, lambda: self.activate_btn.configure(
            state="normal",
            text=self.texts[self.current_lang]["submit"],
            fg_color="#0066cc"
        ))

def main():
    """Точка входа в программу"""
    try:
        app = ModernActivationApp()
    except Exception as e:
        messagebox.showerror("Error", f"Failed to start application: {e}")

if __name__ == "__main__":
    main()
