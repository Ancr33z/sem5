import tkinter as tk
from tkinter import simpledialog
import math
import numpy as np
import os 

class CPlot3D:
    def __init__(self):
        # Начальные значения координат камеры по умолчанию
        self.r = 10      # расстояние до камеры
        self.theta = 45  # азимут θ (горизонтальный угол)
        self.phi = 45    # угол подъема φ (вертикальный угол)
        self.scale = 15  # Уменьшен масштаб
        self.center_x = 400
        self.center_y = 300
        
    def set_camera(self, theta, phi):
        self.theta = theta
        self.phi = phi
        
    def project_point(self, x, y, z):
        """Аксонометрическая проекция 3D точки в 2D"""
        theta_rad = math.radians(self.theta)
        phi_rad = math.radians(self.phi)
        
        # Матрица поворота для аксонометрической проекции
        # Поворот вокруг оси Y на угол theta
        x1 = x * math.cos(theta_rad) + z * math.sin(theta_rad)
        z1 = -x * math.sin(theta_rad) + z * math.cos(theta_rad)
        
        # Поворот вокруг оси X на угол phi
        y1 = y * math.cos(phi_rad) - z1 * math.sin(phi_rad)
        z_final = y * math.sin(phi_rad) + z1 * math.cos(phi_rad)
        
        # Проекция на плоскость (ортографическая)
        x_2d = self.center_x + x1 * self.scale
        y_2d = self.center_y - y1 * self.scale
        
        return x_2d, y_2d, z_final
        
    def elliptic_paraboloid(self, x, y):
        """Эллиптический параболоид: z = x^2 + y^2"""
        return x**2 + y**2
        
    def hyperbolic_paraboloid(self, x, y):
        """Гиперболический параболоид: z = x^2 - y^2"""
        return x**2 - y**2
        
    def hemisphere(self, x, y):
        """Верхняя полусфера: z = sqrt(9 - x^2 - y^2)"""
        r_squared = x**2 + y**2
        if r_squared <= 9:
            return math.sqrt(9 - r_squared)
        else:
            return 0

class SurfaceApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Лабораторная работа №8 - Поверхности второго порядка")
        self.root.geometry("800x600")
        
        self.canvas = tk.Canvas(root, width=800, height=600, bg="white")
        self.canvas.pack()
        
        self.plot3d = CPlot3D()
        self.current_surface = None
        
        # Переменные для перемещения и масштабирования
        self.offset_x = 0
        self.offset_y = 0
        self.drag_start_x = 0
        self.drag_start_y = 0
        self.is_dragging = False
        
        self.create_menu()
        self.setup_mouse_controls()
        self.update_camera_display()
        
    def setup_mouse_controls(self):
        """Настройка обработчиков мыши для перемещения и масштабирования"""
        # Перемещение мышью
        self.canvas.bind("<ButtonPress-1>", self.start_drag)
        self.canvas.bind("<B1-Motion>", self.on_drag)
        self.canvas.bind("<ButtonRelease-1>", self.stop_drag)
        
        # Масштабирование колесом мыши
        self.canvas.bind("<MouseWheel>", self.on_mousewheel)  # Windows
        self.canvas.bind("<Button-4>", self.on_mousewheel)    # Linux
        self.canvas.bind("<Button-5>", self.on_mousewheel)    # Linux
        
    def start_drag(self, event):
        """Начало перемещения"""
        self.is_dragging = True
        self.drag_start_x = event.x
        self.drag_start_y = event.y
        
    def on_drag(self, event):
        """Перемещение изображения"""
        if self.is_dragging:
            dx = event.x - self.drag_start_x
            dy = event.y - self.drag_start_y
            self.offset_x += dx
            self.offset_y += dy
            self.drag_start_x = event.x
            self.drag_start_y = event.y
            
            if self.current_surface:
                self.show_surface(self.current_surface)
                
    def stop_drag(self, event):
        """Конец перемещения"""
        self.is_dragging = False
        
    def on_mousewheel(self, event):
        """Масштабирование колесом мыши"""
        if event.delta > 0 or event.num == 4:  # Вверх или кнопка 4 (Linux)
            self.plot3d.scale *= 1.1
        else:  # Вниз или кнопка 5 (Linux)
            self.plot3d.scale /= 1.1
            
        # Ограничиваем масштаб
        self.plot3d.scale = max(5, min(100, self.plot3d.scale))
        
        if self.current_surface:
            self.show_surface(self.current_surface)
            
    def reset_view(self):
        """Сброс вида к начальному положению"""
        self.offset_x = 0
        self.offset_y = 0
        self.plot3d.scale = 15
        if self.current_surface:
            self.show_surface(self.current_surface)
        
    def create_menu(self):
        menubar = tk.Menu(self.root)
        self.root.config(menu=menubar)
        
        # Меню фигур
        figure_menu = tk.Menu(menubar, tearoff=0)
        menubar.add_cascade(label="Фигура", menu=figure_menu)
        
        figure_menu.add_command(label="Эллиптический параболоид",
                                command=lambda: self.show_surface("elliptic"))
        figure_menu.add_command(label="Гиперболический параболоид",
                                command=lambda: self.show_surface("hyperbolic"))
        figure_menu.add_command(label="Полусфера",
                                command=lambda: self.show_surface("hemisphere"))
        
        # Меню положения камеры
        camera_menu = tk.Menu(menubar, tearoff=0)
        menubar.add_cascade(label="Положение камеры", menu=camera_menu)
        
        camera_menu.add_command(label="По умолчанию", 
                                command=self.set_default_camera)
        camera_menu.add_command(label="Изменить", 
                                command=self.change_camera_position)
        
        # Меню вида
        view_menu = tk.Menu(menubar, tearoff=0)
        menubar.add_cascade(label="Вид", menu=view_menu)
        view_menu.add_command(label="Сброс вида", command=self.reset_view)
        
    def update_camera_display(self):
        """Обновляет отображение текущих координат камеры"""
        self.canvas.delete("camera_info")
        info_text = f"θ={self.plot3d.theta}°, φ={self.plot3d.phi}° Масштаб: {self.plot3d.scale:.1f}"
        self.canvas.create_text(150, 20, text=info_text, 
                                font=("Arial", 12), tags="camera_info", fill="black")
        
        # Добавляем подсказку по управлению
        help_text = "ЛКМ - перемещать, Колесо - масштабировать"
        self.canvas.create_text(400, 20, text=help_text,
                               font=("Arial", 10), tags="help_info", fill="gray")
        
    def set_default_camera(self):
        """Устанавливает положение камеры по умолчанию"""
        self.plot3d.set_camera(45, 45)
        if self.current_surface:
            self.show_surface(self.current_surface)
            
    def change_camera_position(self):
        """Изменяет положение камеры через диалоговое окно"""
        try:
            theta = simpledialog.askfloat("Угол theta", "Введите угол theta (в градусах):", 
                                        initialvalue=self.plot3d.theta)
            phi = simpledialog.askfloat("Угол phi", "Введите угол phi (в градусах):", 
                                        initialvalue=self.plot3d.phi)
            
            if theta is not None and phi is not None:
                self.plot3d.set_camera(theta, phi)
                if self.current_surface:
                    self.show_surface(self.current_surface)
                    
        except ValueError:
            pass
            
    def generate_surface_points(self, surface_type):
        """Генерирует точки поверхности согласно требованиям"""
        points = []
        
        # Сохраняем оригинальные центры
        original_center_x = self.plot3d.center_x
        original_center_y = self.plot3d.center_y
        
        # Применяем смещение
        self.plot3d.center_x = original_center_x + self.offset_x
        self.plot3d.center_y = original_center_y + self.offset_y
        
        if surface_type == "elliptic":
            # Эллиптический параболоид: -5 <= x,y <= 5, Δx=0.25, Δy=0.25
            x_range = np.arange(-5, 5.1, 0.25)
            y_range = np.arange(-5, 5.1, 0.25)
            for x in x_range:
                row = []
                for y in y_range:
                    z = self.plot3d.elliptic_paraboloid(x, y)
                    x2d, y2d, depth = self.plot3d.project_point(x, y, z)
                    row.append((x2d, y2d, depth))
                points.append(row)
                
        elif surface_type == "hyperbolic":
            # Гиперболический параболоид: -5 <= x,y <= 5, Δx=0.25, Δy=0.25
            x_range = np.arange(-5, 5.1, 0.25)
            y_range = np.arange(-5, 5.1, 0.25)
            for x in x_range:
                row = []
                for y in y_range:
                    z = self.plot3d.hyperbolic_paraboloid(x, y)
                    x2d, y2d, depth = self.plot3d.project_point(x, y, z)
                    row.append((x2d, y2d, depth))
                points.append(row)
                
        elif surface_type == "hemisphere":
            # Полусфера: -3 <= x,y <= 3, Δx=0.25, Δy=0.25
            x_range = np.arange(-3, 3.1, 0.25)
            y_range = np.arange(-3, 3.1, 0.25)
            for x in x_range:
                row = []
                for y in y_range:
                    z = self.plot3d.hemisphere(x, y)
                    x2d, y2d, depth = self.plot3d.project_point(x, y, z)
                    row.append((x2d, y2d, depth))
                points.append(row)
        
        # Восстанавливаем оригинальные центры
        self.plot3d.center_x = original_center_x
        self.plot3d.center_y = original_center_y
                
        return points
        
    def painter_algorithm_draw(self, surface_type):
        """Алгоритм художника для удаления невидимых граней"""
        points = self.generate_surface_points(surface_type)

        # Создаем полигоны (квадраты между точками)
        polygons = []
        for i in range(len(points) - 1):
            for j in range(len(points[i]) - 1):
                p1 = points[i][j]      # (x, y, depth)
                p2 = points[i][j+1]
                p3 = points[i+1][j+1]
                p4 = points[i+1][j]

                # Вычисляем нормаль к полигону
                v1 = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]]
                v2 = [p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2]]

                normal = [
                    v1[1] * v2[2] - v1[2] * v2[1],
                    v1[2] * v2[0] - v1[0] * v2[2],
                    v1[0] * v2[1] - v1[1] * v2[0]
                ]

                # Вектор взгляда (камера смотрит в -z)
                view_vector = [0, 0, -1]

                dot_product = (
                    normal[0] * view_vector[0] +
                    normal[1] * view_vector[1] +
                    normal[2] * view_vector[2]
                )

                if dot_product > 0:
                    avg_depth = (p1[2] + p2[2] + p3[2] + p4[2]) / 4
                    polygons.append({
                        "points": [p1, p2, p3, p4],
                        "depth": avg_depth
                    })

        # Путь к файлу рядом со скриптом
        log_path = os.path.join(os.path.dirname(__file__), "tempFile.txt")

        # ---- depth ДО сортировки ----
        depths_before = [p["depth"] for p in polygons]
        with open(log_path, "w", encoding="utf-8") as f:
            f.write("Depths BEFORE sort:\n")
            f.write(", ".join(f"{d:.4f}" for d in depths_before))
            f.write("\n\n")

        # Сортировка по глубине
        polygons.sort(key=lambda p: p["depth"])

        # ---- depth ПОСЛЕ сортировки ----
        depths_after = [p["depth"] for p in polygons]
        with open(log_path, "a", encoding="utf-8") as f:
            f.write("Depths AFTER sort:\n")
            f.write(", ".join(f"{d:.4f}" for d in depths_after))
            f.write("\n")

        # Рисуем полигоны в порядке от дальних к ближним
        for polygon in polygons:
            points_2d = [(p[0], p[1]) for p in polygon["points"]]

            if surface_type == "elliptic":
                depth_factor = max(0, min(1, (polygon["depth"] + 25) / 75))
                blue = int(50 + 200 * depth_factor)
                color = f'#0000{blue:02x}'
            elif surface_type == "hyperbolic":
                depth_factor = max(0, min(1, (polygon["depth"] + 25) / 75))
                red = int(50 + 200 * depth_factor)
                color = f'#{red:02x}0000'
            else:  # hemisphere
                depth_factor = max(0, min(1, (polygon["depth"] + 3) / 10))
                green = int(50 + 200 * depth_factor)
                color = f'#00{green:02x}00'

            self.canvas.create_polygon(points_2d, fill=color, outline="black", width=1)
            
    def show_surface(self, surface_type):
        """Отображает выбранную поверхность"""
        self.current_surface = surface_type
        self.canvas.delete("all")
        self.update_camera_display()
        
        # Рисуем поверхность с использованием алгоритма художника
        self.painter_algorithm_draw(surface_type)
        
        # Добавляем подпись
        titles = {
            "elliptic": "Эллиптический параболоид: z = x² + y², x∈[-5,5], y∈[-5,5], Δx=0.25, Δy=0.25",
            "hyperbolic": "Гиперболический параболоид: z = x² - y², x∈[-5,5], y∈[-5,5], Δx=0.25, Δy=0.25", 
            "hemisphere": "Верхняя полусфера: z = √(9 - x² - y²), x∈[-3,3], y∈[-3,3], Δx=0.25, Δy=0.25"
        }
        
        self.canvas.create_text(400, 580, text=titles[surface_type], 
                                font=("Arial", 10), fill="black")

if __name__ == "__main__":
    root = tk.Tk()
    app = SurfaceApp(root)
    root.mainloop()