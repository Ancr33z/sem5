#include <iostream>
#include <windows.h>  // Для GetTickCount64() и измерения времени
#include <cstdlib>    // Для std::atoi

// Функция для проверки, является ли число простым
bool isPrime(long long num) {
    if (num <= 1) return false;
    for (long long i = 2; i * i <= num; ++i) {
        if (num % i == 0) return false;
    }
    return true;
}

int main(int argc, char* argv[]) {
    setlocale(LC_ALL, "rus");

    // Проверяем, что передано значение времени через аргументы командной строки
    if (argc < 2) {
        std::cerr << "Ошибка: не указан параметр времени.\n";
        std::cerr << "Пример: program.exe 10\n";
        return 1;
    }

    // Получаем время из аргумента командной строки
    long long timeLimit = std::atoi(argv[1]);

    // Проверяем, что время больше 0
    if (timeLimit <= 0) {
        std::cerr << "Ошибка: время должно быть больше 0.\n";
        return 1;
    }

    // Конвертируем время в миллисекунды
    DWORD timeLimitMs = timeLimit * 1000;

    long long count = 0;  // Счётчик простых чисел
    long long num = 2;    // Начинаем с 2, первое простое число

    DWORD startTime = GetTickCount64();  // Время начала работы программы

    // Пока не прошло заданное время
    while (GetTickCount64() - startTime < timeLimitMs) {
        if (isPrime(num)) {
            count++;
            std::cout << count << ". " << num << std::endl;
        }
        num++;
    }

    DWORD endTime = GetTickCount64();  // Время завершения работы программы
    DWORD elapsedTime = endTime - startTime;  // Время, затраченное на выполнение программы

    std::cout << "\nВремя выполнения программы: " << elapsedTime << " миллисекунд." << std::endl;

    return 0;
}
