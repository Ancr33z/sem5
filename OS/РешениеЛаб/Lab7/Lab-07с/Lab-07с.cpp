#include <iostream>
#include <windows.h>

int main() {
    setlocale(LC_ALL, "rus");

    DWORD startTime = GetTickCount64();  // Время старта программы
    DWORD currentTime;
    long long iterationCount = 0;  // Подсчёт итераций

    // Таймер для отслеживания времени 3 секунды
    DWORD lastPrintedTime = 0;

    while (true) {
        currentTime = GetTickCount64();  // Текущее время

        iterationCount += 1000000;  // Увеличиваем счётчик на миллион за каждую итерацию

        // Выводим значение счётчика каждые 3 секунды
        if (currentTime - startTime >= 3000 && (currentTime - lastPrintedTime) >= 3000) {
            std::cout << "Количество итераций через " << (currentTime - startTime) / 1000 << " секунд: " << iterationCount << std::endl;
            lastPrintedTime = currentTime;  // Обновляем время последнего вывода
        }

        // Завершаем программу через 15 секунд
        if (currentTime - startTime >= 15000) {
            std::cout << "Итерации через 15 секунд (итог): " << iterationCount << std::endl;
            break;  // Завершаем выполнение программы
        }

        // Ожидаем 1 миллисекунду, чтобы не перегружать процессор
        Sleep(1);
    }

    return 0;
}
