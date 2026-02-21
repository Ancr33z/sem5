#pragma once
#include <Windows.h>
#include <objbase.h> 
#include <initguid.h> // Добавляет определения GUID

// Генерация GUID для компонентов (можно сгенерировать свои через guidgen.exe, но можно использовать эти)
// {5B93347F-116F-4093-84F3-80C4701E2001}
static const CLSID CLSID_OS12 =
{ 0x5b93347f, 0x116f, 0x4093, { 0x84, 0xf3, 0x80, 0xc4, 0x70, 0x1e, 0x20, 0x1 } };

// {A817E7A2-43FA-11D0-9E44-00AA00B67701}
static const IID IID_IAdder =
{ 0xa817e7a2, 0x43fa, 0x11d0, { 0x9e, 0x44, 0x00, 0xaa, 0x00, 0xb6, 0x77, 0x1 } };

// {A817E7A3-43FA-11D0-9E44-00AA00B67702}
static const IID IID_IMultiplier =
{ 0xa817e7a3, 0x43fa, 0x11d0, { 0x9e, 0x44, 0x00, 0xaa, 0x00, 0xb6, 0x77, 0x2 } };

// Интерфейс IAdder
interface IAdder : IUnknown
{
    virtual HRESULT __stdcall Add(const double x, const double y, double& z) = 0;
    virtual HRESULT __stdcall Sub(const double x, const double y, double& z) = 0;
};

// Интерфейс IMultiplier
interface IMultiplier : IUnknown
{
    virtual HRESULT __stdcall Mul(const double x, const double y, double& z) = 0;
    virtual HRESULT __stdcall Div(const double x, const double y, double& z) = 0;
};