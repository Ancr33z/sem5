#include <iostream>
#include <windows.h>
#include <iomanip>

int main() {
    SYSTEMTIME localTime;
    SYSTEMTIME utcTime;

    // Получаем локальное время
    GetLocalTime(&localTime);
    // Получаем время UTC
    GetSystemTime(&utcTime);

    // Вычисляем разницу в часах и минутах
    int hoursDifference = localTime.wHour - utcTime.wHour;
    int minutesDifference = localTime.wMinute - utcTime.wMinute;

    // Корректировка разницы, если минута не совпадает
    if (minutesDifference < 0) {
        minutesDifference += 60;
        hoursDifference--;
    }

    // Форматируем дату и время в нужный формат
    std::cout << std::setfill('0') << std::setw(4) << localTime.wYear << "-"
        << std::setw(2) << localTime.wMonth << "-"
        << std::setw(2) << localTime.wDay << "T"
        << std::setw(2) << localTime.wHour << ":"
        << std::setw(2) << localTime.wMinute << ":"
        << std::setw(2) << localTime.wSecond;

    // Выводим смещение часового пояса
    std::cout << (hoursDifference >= 0 ? "+" : "-")
        << std::setw(2) << std::abs(hoursDifference) << ":"
        << std::setw(2) << std::abs(minutesDifference) << std::endl;

    return 0;
}
