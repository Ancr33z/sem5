#include <iostream>
#include <windows.h>

int main() {
    setlocale(LC_ALL, "rus");

    DWORD startTime = GetTickCount64();  // Время старта программы
    DWORD currentTime;
    long long iterationCount = 0;  // Используем long long для более высокого диапазона

    // Переменные для отслеживания времени, прошедшего с начала работы программы
    DWORD lastPrinted5Sec = 0;
    DWORD lastPrinted10Sec = 0;
    DWORD lastPrinted15Sec = 0;

    while (true) {
        currentTime = GetTickCount64();  // Текущее время

        // Увеличиваем счётчик на миллион за каждую итерацию
        iterationCount += 1000000;  // Значения счётчика будут в миллионах

        // Выводим итерации через 5 секунд
        if (currentTime - startTime >= 5000 && lastPrinted5Sec == 0) {
            std::cout << "Итерации через 5 секунд: " << iterationCount << std::endl;
            lastPrinted5Sec = currentTime;
        }

        // Выводим итерации через 10 секунд
        if (currentTime - startTime >= 10000 && lastPrinted10Sec == 0) {
            std::cout << "Итерации через 10 секунд: " << iterationCount << std::endl;
            lastPrinted10Sec = currentTime;
        }

        // Завершаем работу программы через 15 секунд
        if (currentTime - startTime >= 15000 && lastPrinted15Sec == 0) {
            std::cout << "Итерации через 15 секунд (итог): " << iterationCount << std::endl;
            break;  // Завершаем выполнение программы
        }

        // Ожидаем 1 миллисекунду для предотвращения перегрузки процессора
        Sleep(1);  // Пауза на 1 миллисекунду
    }

    return 0;
}






//include <iostream>
//#include <windows.h>
//
//int main() {
//    setlocale(LC_ALL, "rus");
//    DWORD startTime = GetTickCount64();  // Время старта программы
//    DWORD currentTime;
//    long long iterationCount = 0;  // Используем long long для более высокого диапазона
//
//    // Переменные для отслеживания времени, прошедшего с начала работы программы
//    DWORD lastPrinted5Sec = 0;
//    DWORD lastPrinted10Sec = 0;
//    DWORD lastPrinted15Sec = 0;
//
//    while (true) {
//        currentTime = GetTickCount64();  // Текущее время
//
//        iterationCount++;  // Подсчёт итераций
//
//        // Выводим итерации через 5 секунд
//        if (currentTime - startTime >= 5000 && lastPrinted5Sec == 0) {
//            std::cout << "Итерации через 5 секунд: " << iterationCount << std::endl;
//            lastPrinted5Sec = currentTime;
//        }
//
//        // Выводим итерации через 10 секунд
//        if (currentTime - startTime >= 10000 && lastPrinted10Sec == 0) {
//            std::cout << "Итерации через 10 секунд: " << iterationCount << std::endl;
//            lastPrinted10Sec = currentTime;
//        }
//
//        // Завершаем работу программы через 15 секунд
//        if (currentTime - startTime >= 15000 && lastPrinted15Sec == 0) {
//            std::cout << "Итерации через 15 секунд (итог): " << iterationCount << std::endl;
//            break;  // Завершаем выполнение программы
//        }
//
//        // Условие для выхода из цикла и завершения программы
//    }
//
//    return 0;
//}
